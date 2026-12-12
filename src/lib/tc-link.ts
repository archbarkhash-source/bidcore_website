import "server-only";
import { db } from "@/lib/db";
import { ensureSoftwareTables } from "@/lib/software-gateway";
import type { CompanyCaller } from "@/lib/tc-account";
import { LINK_ATTEMPTS_PER_HOUR, LINK_CODE_MINUTES, hashLinkCode, newLinkCode, normaliseLinkCode } from "@/lib/tc-link-core";
import { TcError, event } from "@/lib/tc-gateway";

// Connects a signed-in website member to the company account the installed Tender Connect uses (see tc-link-core.ts for the idea).

const secret = () => process.env.SESSION_SECRET || "bidcore";

/** The installed program asks for a code. An earlier unused code of the same account stops working. */
export async function createLinkCode(caller: CompanyCaller): Promise<{ code: string; expiresAt: string }> {
  await ensureSoftwareTables();
  await db.$executeRawUnsafe(`UPDATE tc_link_codes SET used_at = now(), used_by = 'replaced' WHERE account_id = $1::uuid AND used_at IS NULL`, caller.accountId);
  const code = newLinkCode();
  const rows = await db.$queryRawUnsafe<{ expires_at: Date }[]>(
    `INSERT INTO tc_link_codes (code_hash, account_id, created_by, expires_at) VALUES ($1, $2::uuid, $3, now() + ($4 || ' minutes')::interval) RETURNING expires_at`,
    hashLinkCode(code, secret()),
    caller.accountId,
    `activation:${caller.activationId}`,
    String(LINK_CODE_MINUTES),
  );
  await event({ tenantId: caller.tenantId, actor: `program:${caller.activationId}`, event: "link_code_made" });
  return { code, expiresAt: rows[0].expires_at.toISOString() };
}

/** The member types the code. A wrong one is counted (a few tries an hour); a right one is used up. The first member of an account becomes its owner. */
export async function redeemLinkCode(userId: string, input: unknown): Promise<{ accountId: string; name: string | null }> {
  await ensureSoftwareTables();
  const failed = Number(
    (await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM tc_link_attempts WHERE user_id = $1 AND at > now() - interval '1 hour'`, userId))[0]?.n ?? 0,
  );
  if (failed >= LINK_ATTEMPTS_PER_HOUR) throw new TcError(429, "TOO_MANY", "Too many wrong codes. Try again in an hour, or ask the program for a new code.");
  const code = normaliseLinkCode(input);
  const wrong = async () => {
    await db.$executeRawUnsafe(`INSERT INTO tc_link_attempts (user_id) VALUES ($1)`, userId);
    return new TcError(400, "BAD_CODE", "That code is not right, or it has expired. Ask the program for a new one.");
  };
  if (!code) throw await wrong();
  // single use: the row is claimed in one statement, so two members typing the same code cannot both get it
  const claimed = await db.$queryRawUnsafe<{ account_id: string }[]>(
    `UPDATE tc_link_codes SET used_at = now(), used_by = $2 WHERE code_hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING account_id::text`,
    hashLinkCode(code, secret()),
    userId,
  );
  if (!claimed[0]) throw await wrong();
  const accountId = claimed[0].account_id;
  const hasOwner = (await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM tc_account_users WHERE account_id = $1::uuid AND role = 'owner' LIMIT 1`, accountId)).length > 0;
  await db.$executeRawUnsafe(`INSERT INTO tc_account_users (user_id, account_id, role) VALUES ($1, $2::uuid, $3) ON CONFLICT (user_id, account_id) DO NOTHING`, userId, accountId, hasOwner ? "member" : "owner");
  await event({ actor: `member:${userId}`, event: "account_linked", detail: accountId });
  const name = (await db.$queryRawUnsafe<{ name: string | null }[]>(`SELECT name FROM tc_accounts WHERE id = $1::uuid`, accountId))[0]?.name ?? null;
  return { accountId, name };
}

export interface WorkspaceTender {
  id: string;
  ref: string;
  title: string;
  status: string;
  dueAt: string | null;
  invited: number;
  answered: number;
  bids: number;
}

/** The company accounts a member is linked to, with each account's tenders and how many invitations, answers and bids they have (counts only; no quotation is read here). */
export async function workspaceOf(userId: string): Promise<{ accounts: { id: string; name: string | null; role: string; tenders: WorkspaceTender[] }[] }> {
  await ensureSoftwareTables();
  const accts = await db.$queryRawUnsafe<{ id: string; name: string | null; role: string }[]>(
    `SELECT a.id::text, a.name, u.role FROM tc_account_users u JOIN tc_accounts a ON a.id = u.account_id WHERE u.user_id = $1 ORDER BY u.linked_at`,
    userId,
  );
  const accounts = [];
  for (const a of accts) {
    const rows = await db.$queryRawUnsafe<{ id: string; local_ref: string; title: string; status: string; due_at: Date | null; invited: bigint; answered: bigint; bids: bigint }[]>(
      `SELECT t.id::text, t.local_ref, t.title, t.status, t.due_at,
              (SELECT COUNT(*) FROM tc_invitations i WHERE i.tender_id = t.id) AS invited,
              (SELECT COUNT(*) FROM tc_invitations i WHERE i.tender_id = t.id AND i.answer IS NOT NULL) AS answered,
              (SELECT COUNT(DISTINCT b.invitation_id) FROM tc_bids b JOIN tc_invitations i ON i.id = b.invitation_id WHERE i.tender_id = t.id) AS bids
         FROM tc_tenders t WHERE t.account_id = $1::uuid ORDER BY t.updated_at DESC LIMIT 100`,
      a.id,
    );
    accounts.push({
      ...a,
      tenders: rows.map((r) => ({ id: r.id, ref: r.local_ref, title: r.title, status: r.status, dueAt: r.due_at ? r.due_at.toISOString() : null, invited: Number(r.invited), answered: Number(r.answered), bids: Number(r.bids) })),
    });
  }
  return { accounts };
}
