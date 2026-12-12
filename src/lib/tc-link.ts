import "server-only";
import { db } from "@/lib/db";
import { ensureSoftwareTables } from "@/lib/software-gateway";
import type { CompanyCaller } from "@/lib/tc-account";
import { randomUUID } from "node:crypto";
import { LINK_ATTEMPTS_PER_HOUR, LINK_CODE_MINUTES, canManageUsers, hashLinkCode, newLinkCode, normaliseLinkCode, type Role } from "@/lib/tc-link-core";
import { TcError, event } from "@/lib/tc-gateway";
import { linkMemberCompany } from "@/lib/tc-company";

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
    `UPDATE tc_link_codes SET used_at = now(), used_by = $2 WHERE code_hash = $1 AND used_at IS NULL AND expires_at > now() AND created_by LIKE 'activation:%' RETURNING account_id::text`,
    hashLinkCode(code, secret()),
    userId,
  );
  if (!claimed[0]) throw await wrong();
  const accountId = claimed[0].account_id;
  const hasOwner = (await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM tc_account_users WHERE account_id = $1::uuid AND role = 'owner' LIMIT 1`, accountId)).length > 0;
  await db.$executeRawUnsafe(`INSERT INTO tc_account_users (user_id, account_id, role) VALUES ($1, $2::uuid, $3) ON CONFLICT (user_id, account_id) DO NOTHING`, userId, accountId, hasOwner ? "member" : "owner");
  await event({ actor: `member:${userId}`, event: "account_linked", detail: accountId });
  await linkMemberCompany(userId, accountId);
  const name = (await db.$queryRawUnsafe<{ name: string | null }[]>(`SELECT name FROM tc_accounts WHERE id = $1::uuid`, accountId))[0]?.name ?? null;
  return { accountId, name };
}

/** A member with no company account yet starts one on the web (nothing is created until they ask). The member becomes its owner. Returns the account id. */
export async function startWebAccount(userId: string, name: string | null): Promise<string> {
  await ensureSoftwareTables();
  const have = await db.$queryRawUnsafe<{ account_id: string }[]>(`SELECT account_id::text FROM tc_account_users WHERE user_id = $1 ORDER BY linked_at LIMIT 1`, userId);
  if (have[0]) return have[0].account_id;
  const id = randomUUID();
  await db.$executeRawUnsafe(`INSERT INTO tc_accounts (id, name) VALUES ($1::uuid, $2)`, id, name);
  await db.$executeRawUnsafe(`INSERT INTO tc_account_users (user_id, account_id, role) VALUES ($1, $2::uuid, 'owner')`, userId, id);
  await event({ actor: `member:${userId}`, event: "web_account_started", detail: id });
  await linkMemberCompany(userId, id);
  return id;
}

/** The owner of an account asks for a code to type into an installed program, which then joins this account. */
export async function createMemberLinkCode(userId: string): Promise<{ code: string; expiresAt: string }> {
  await ensureSoftwareTables();
  const mine = await db.$queryRawUnsafe<{ account_id: string; role: string }[]>(`SELECT account_id::text, role FROM tc_account_users WHERE user_id = $1 ORDER BY linked_at LIMIT 1`, userId);
  if (!mine[0]) throw new TcError(409, "NO_ACCOUNT", "Start your Tender Connect account first.");
  if (!canManageUsers(mine[0].role as Role)) throw new TcError(403, "NOT_OWNER", "Only the owner of the company account can connect another program.");
  await db.$executeRawUnsafe(`UPDATE tc_link_codes SET used_at = now(), used_by = 'replaced' WHERE account_id = $1::uuid AND used_at IS NULL AND created_by LIKE 'member:%'`, mine[0].account_id);
  const code = newLinkCode();
  const rows = await db.$queryRawUnsafe<{ expires_at: Date }[]>(
    `INSERT INTO tc_link_codes (code_hash, account_id, created_by, expires_at) VALUES ($1, $2::uuid, $3, now() + ($4 || ' minutes')::interval) RETURNING expires_at`,
    hashLinkCode(code, secret()),
    mine[0].account_id,
    `member:${userId}`,
    String(LINK_CODE_MINUTES),
  );
  return { code, expiresAt: rows[0].expires_at.toISOString() };
}

/** The installed program sends the code a member made on the web: the program's licence then belongs to that member's account. Refused when the program's own account already holds
 *  tenders, because moving them would hide history; that case is for support, never done silently. */
export async function joinAccountByCode(caller: CompanyCaller, input: unknown): Promise<{ accountName: string | null }> {
  await ensureSoftwareTables();
  const code = normaliseLinkCode(input);
  if (!code) throw new TcError(400, "BAD_CODE", "That code is not right, or it has expired. Make a new one on bidcore.in/workspace.");
  const target = await db.$queryRawUnsafe<{ account_id: string }[]>(
    `SELECT account_id::text FROM tc_link_codes WHERE code_hash = $1 AND used_at IS NULL AND expires_at > now() AND created_by LIKE 'member:%'`,
    hashLinkCode(code, secret()),
  );
  if (!target[0]) throw new TcError(400, "BAD_CODE", "That code is not right, or it has expired. Make a new one on bidcore.in/workspace.");
  if (target[0].account_id === caller.accountId) throw new TcError(409, "ALREADY", "This program already belongs to that account.");
  const held = await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM tc_tenders WHERE account_id = $1::uuid`, caller.accountId);
  if (Number(held[0]?.n ?? 0) > 0) throw new TcError(409, "HAS_TENDERS", "This program already has published tenders under its own account, so it cannot be moved to another account here. Contact support to merge them.");
  const claimed = await db.$queryRawUnsafe<unknown[]>(`UPDATE tc_link_codes SET used_at = now(), used_by = $2 WHERE code_hash = $1 AND used_at IS NULL RETURNING 1`, hashLinkCode(code, secret()), `activation:${caller.activationId}`);
  if (!claimed.length) throw new TcError(400, "BAD_CODE", "That code was just used. Make a new one on bidcore.in/workspace.");
  await db.$executeRawUnsafe(`UPDATE tc_account_tenants SET account_id = $2::uuid, linked_by = 'member_code' WHERE tenant_id = ANY($1::text[])`, caller.tenants, target[0].account_id);
  await event({ tenantId: caller.tenantId, actor: `program:${caller.activationId}`, event: "program_joined_account", detail: target[0].account_id });
  const name = (await db.$queryRawUnsafe<{ name: string | null }[]>(`SELECT name FROM tc_accounts WHERE id = $1::uuid`, target[0].account_id))[0]?.name ?? null;
  return { accountName: name };
}

export interface ConnectedProgram {
  product: string;
  computer: string; // the first characters of the computer code only
  appVersion: string | null;
  lastSeen: string;
  active: boolean;
}

/** The installed programs that use a company account (their licence activations), newest first. */
export async function connectedPrograms(accountId: string): Promise<ConnectedProgram[]> {
  await ensureSoftwareTables();
  const rows = await db.$queryRawUnsafe<{ product: string; machine: string; app_version: string | null; last_seen_at: Date; deactivated_at: Date | null; expires: Date }[]>(
    `SELECT a.product, a.machine, a.app_version, a.last_seen_at, a.deactivated_at, a.licence_expires_at AS expires
       FROM software_activations a JOIN tc_account_tenants t ON t.tenant_id = COALESCE(a.tenant_id, CASE WHEN a.licence_id LIKE 'trial:%' THEN a.licence_id ELSE 'lic:' || a.licence_id END)
      WHERE t.account_id = $1::uuid ORDER BY a.last_seen_at DESC LIMIT 20`,
    accountId,
  );
  return rows.map((r) => ({ product: r.product, computer: `${r.machine.slice(0, 6)}…`, appVersion: r.app_version, lastSeen: r.last_seen_at.toISOString(), active: !r.deactivated_at && r.expires > new Date() }));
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
export async function workspaceOf(userId: string): Promise<{ accounts: { id: string; name: string | null; role: string; tenders: WorkspaceTender[]; programs: ConnectedProgram[] }[] }> {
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
      programs: await connectedPrograms(a.id),
      tenders: rows.map((r) => ({ id: r.id, ref: r.local_ref, title: r.title, status: r.status, dueAt: r.due_at ? r.due_at.toISOString() : null, invited: Number(r.invited), answered: Number(r.answered), bids: Number(r.bids) })),
    });
  }
  return { accounts };
}
