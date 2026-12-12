// Which directory company each Tender Connect company account is. A company with an account (a free trial included) shows the "Tender Connect user" badge; the admin sees
// all of them in one list (admin/tender-connect-users). The link is stored in tc_account_company (directory-schema.ts, no foreign keys, so the directory never depends on the
// Tender Connect tables). A website member's own company is linked by itself when the member joins an account; any other company is linked by the admin.
import "server-only";
import { db } from "@/lib/db";
import { ensureTables } from "@/lib/directory";
import { ensureSoftwareTables } from "@/lib/software-gateway";
import { AdminError, adminAudit } from "@/lib/admin-tenders";
import { normaliseName } from "@/lib/tender-contact-core";

/** A company's `updated_at` moves, so the installed programs (which sync the directory by that time) pick up the badge change. */
const touch = (key: string) => db.$executeRawUnsafe(`UPDATE directory_companies SET updated_at = now() WHERE key = $1`, key);

/** Links an account to a directory company. Does nothing when it is linked already. */
export async function linkAccountCompany(accountId: string, companyKey: string, by: string): Promise<void> {
  await ensureTables();
  const added = await db.$queryRawUnsafe<unknown[]>(
    `INSERT INTO tc_account_company (account_id, company_key, linked_by) VALUES ($1::uuid, $2, $3) ON CONFLICT (account_id, company_key) DO NOTHING RETURNING 1`,
    accountId,
    companyKey,
    by,
  );
  if (added.length) await touch(companyKey);
}

/** A member who joins a company account: the member's own directory company (when they have one) is that account's company. Never fails the join. */
export async function linkMemberCompany(userId: string, accountId: string): Promise<void> {
  try {
    await ensureTables();
    const own = await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM directory_companies WHERE key = $1`, `member:${userId}`);
    if (own.length) await linkAccountCompany(accountId, `member:${userId}`, "member");
  } catch {
    /* the badge is a convenience; the admin can link the company by hand */
  }
}

export interface TcUserCompany {
  id: number;
  slug: string;
  name: string;
  city: string;
  verified: boolean;
  listed: boolean;
  member: boolean;
  tenderHidden: boolean;
  linkedBy: string;
}
export interface TcUserProgram {
  product: string;
  licensee: string | null;
  trial: boolean;
  computer: string;
  lastSeen: string;
  active: boolean;
  expires: string;
}
export interface TcUserMember {
  name: string;
  email: string;
  phone: string;
  companyName: string;
  role: string;
}
export interface TcUser {
  accountId: string;
  name: string | null;
  since: string;
  lastSeen: string | null;
  tenders: number;
  programs: TcUserProgram[];
  members: TcUserMember[];
  companies: TcUserCompany[];
  suggestions: { id: number; slug: string; name: string; city: string }[];
}

const asciiName = (s: string) => normaliseName(s).replace(/[^a-z0-9]/g, "");

/** Every Tender Connect company account with its programs (trial or licensed), members, tenders and the directory company it is. `q` filters by account, licensee, member or company name. */
export async function listTcUsers(q: string, show: "all" | "unlinked" | "trial" = "all"): Promise<{ users: TcUser[]; total: number }> {
  await ensureSoftwareTables();
  await ensureTables();
  // members who joined an account before this list existed: their own company is the account's company
  await db.$executeRawUnsafe(
    `WITH added AS (
       INSERT INTO tc_account_company (account_id, company_key, linked_by)
       SELECT u.account_id, 'member:' || u.user_id, 'member' FROM tc_account_users u WHERE EXISTS (SELECT 1 FROM directory_companies d WHERE d.key = 'member:' || u.user_id)
       ON CONFLICT (account_id, company_key) DO NOTHING RETURNING company_key)
     UPDATE directory_companies SET updated_at = now() WHERE key IN (SELECT company_key FROM added)`,
  );
  const like = `%${q.trim().slice(0, 100)}%`;
  const accts = await db.$queryRawUnsafe<{ id: string; name: string | null; created_at: Date }[]>(
    `SELECT a.id::text, a.name, a.created_at FROM tc_accounts a
      WHERE ($1 = '%%' OR a.name ILIKE $1
         OR EXISTS (SELECT 1 FROM tc_account_tenants t JOIN software_activations s ON t.tenant_id = COALESCE(s.tenant_id, CASE WHEN s.licence_id LIKE 'trial:%' THEN s.licence_id ELSE 'lic:' || s.licence_id END) WHERE t.account_id = a.id AND s.licensee ILIKE $1)
         OR EXISTS (SELECT 1 FROM tc_account_users u JOIN users m ON m.id = u.user_id WHERE u.account_id = a.id AND (m.name ILIKE $1 OR m.email ILIKE $1 OR m."companyName" ILIKE $1))
         OR EXISTS (SELECT 1 FROM tc_account_company c JOIN directory_companies d ON d.key = c.company_key WHERE c.account_id = a.id AND d.name ILIKE $1))
      ORDER BY a.created_at DESC LIMIT 500`,
    like,
  );
  const ids = accts.map((a) => a.id);
  const [programs, tenders, members, companies] = ids.length
    ? await Promise.all([
        db.$queryRawUnsafe<{ account_id: string; product: string; licensee: string | null; licence_id: string; tenant_id: string | null; machine: string; last_seen_at: Date; deactivated_at: Date | null; expires: Date }[]>(
          `SELECT t.account_id::text, s.product, s.licensee, s.licence_id, s.tenant_id, s.machine, s.last_seen_at, s.deactivated_at, s.licence_expires_at AS expires
             FROM tc_account_tenants t JOIN software_activations s ON t.tenant_id = COALESCE(s.tenant_id, CASE WHEN s.licence_id LIKE 'trial:%' THEN s.licence_id ELSE 'lic:' || s.licence_id END)
            WHERE t.account_id = ANY($1::uuid[]) ORDER BY s.last_seen_at DESC`,
          ids,
        ),
        db.$queryRawUnsafe<{ account_id: string; n: bigint }[]>(`SELECT account_id::text, COUNT(*) AS n FROM tc_tenders WHERE account_id = ANY($1::uuid[]) GROUP BY account_id`, ids),
        db.$queryRawUnsafe<{ account_id: string; role: string; name: string | null; email: string | null; phone: string | null; company: string | null }[]>(
          `SELECT u.account_id::text, u.role, m.name, m.email, m.phone, m."companyName" AS company FROM tc_account_users u LEFT JOIN users m ON m.id = u.user_id WHERE u.account_id = ANY($1::uuid[]) ORDER BY u.linked_at`,
          ids,
        ),
        db.$queryRawUnsafe<{ account_id: string; id: number; slug: string; name: string; city: string; verified: boolean; listed: boolean; member: boolean; tender_hidden: boolean; linked_by: string }[]>(
          `SELECT c.account_id::text, d.id, d.slug, d.name, d.city, (d.admin_verified_at IS NOT NULL) AS verified, d.listed, (d.key LIKE 'member:%') AS member, d.tender_hidden, c.linked_by
             FROM tc_account_company c JOIN directory_companies d ON d.key = c.company_key WHERE c.account_id = ANY($1::uuid[]) ORDER BY c.linked_at`,
          ids,
        ),
      ])
    : [[], [], [], []];

  // name matches offered for an account that is not linked yet (the admin decides; nothing is linked by a guess)
  const wanted = new Map<string, string[]>();
  for (const a of accts) {
    const names = [a.name, ...programs.filter((p) => p.account_id === a.id).map((p) => p.licensee), ...members.filter((m) => m.account_id === a.id).map((m) => m.company)];
    const keys = [...new Set(names.filter((n): n is string => !!n).map(asciiName).filter((k) => k.length >= 4))];
    if (keys.length && !companies.some((c) => c.account_id === a.id)) wanted.set(a.id, keys);
  }
  const allKeys = [...new Set([...wanted.values()].flat())];
  const found = allKeys.length
    ? await db.$queryRawUnsafe<{ id: number; slug: string; name: string; city: string; k: string }[]>(
        `SELECT id, slug, name, city, lower(regexp_replace(name, '[^A-Za-z0-9]+', '', 'g')) AS k FROM directory_companies WHERE listed = TRUE AND lower(regexp_replace(name, '[^A-Za-z0-9]+', '', 'g')) = ANY($1::text[]) LIMIT 500`,
        allKeys,
      )
    : [];

  let users: TcUser[] = accts.map((a) => {
    const mine = programs.filter((p) => p.account_id === a.id);
    const keys = wanted.get(a.id) ?? [];
    return {
      accountId: a.id,
      name: a.name,
      since: a.created_at.toISOString(),
      lastSeen: mine[0] ? mine[0].last_seen_at.toISOString() : null,
      tenders: Number(tenders.find((t) => t.account_id === a.id)?.n ?? 0),
      programs: mine.map((p) => ({
        product: p.product,
        licensee: p.licensee,
        trial: (p.tenant_id ?? p.licence_id).startsWith("trial:"),
        computer: `${p.machine.slice(0, 6)}…`,
        lastSeen: p.last_seen_at.toISOString(),
        active: !p.deactivated_at && p.expires > new Date(),
        expires: p.expires.toISOString(),
      })),
      members: members.filter((m) => m.account_id === a.id).map((m) => ({ name: m.name ?? "", email: m.email ?? "", phone: m.phone ?? "", companyName: m.company ?? "", role: m.role })),
      companies: companies.filter((c) => c.account_id === a.id).map((c) => ({ id: c.id, slug: c.slug, name: c.name, city: c.city, verified: c.verified, listed: c.listed, member: c.member, tenderHidden: c.tender_hidden, linkedBy: c.linked_by })),
      suggestions: found.filter((f) => keys.includes(f.k)).slice(0, 5).map(({ id, slug, name, city }) => ({ id, slug, name, city })),
    };
  });
  if (show === "unlinked") users = users.filter((u) => u.companies.length === 0);
  if (show === "trial") users = users.filter((u) => u.programs.length > 0 && u.programs.every((p) => p.trial));
  return { users, total: users.length };
}

/** The admin links an account to a directory company, or takes the link away. */
export async function setAccountCompany(accountId: string, companyId: number, link: boolean, admin: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(accountId) || !Number.isInteger(companyId) || companyId < 1) throw new AdminError(400, "BAD_ID", "Choose a Tender Connect account and a company.");
  await ensureSoftwareTables();
  await ensureTables();
  const acct = await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM tc_accounts WHERE id = $1::uuid`, accountId);
  if (!acct.length) throw new AdminError(404, "NO_ACCOUNT", "No such Tender Connect account.");
  const co = (await db.$queryRawUnsafe<{ key: string; name: string }[]>(`SELECT key, name FROM directory_companies WHERE id = $1`, companyId))[0];
  if (!co) throw new AdminError(404, "NOT_FOUND", "No such company.");
  if (link) {
    await linkAccountCompany(accountId, co.key, "admin");
  } else {
    await db.$executeRawUnsafe(`DELETE FROM tc_account_company WHERE account_id = $1::uuid AND company_key = $2`, accountId, co.key);
    await touch(co.key);
  }
  await adminAudit(admin, link ? "tc_company_link" : "tc_company_unlink", null, null, { accountId, companyId, name: co.name });
}
