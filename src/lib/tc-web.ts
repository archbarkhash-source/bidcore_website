import "server-only";
// Tender Connect on the web: a signed-in member creates a tender, invites directory companies and reads their quotations in the browser. It uses the same tables and the
// same functions as the installed program (tc-gateway.ts), so a tender made here and one made in the program belong to the one company account.
// Rules: the member needs a company profile and a running free trial (30 days from "Start free trial"), or an account that already has an installed program.
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { ensureSoftwareTables } from "@/lib/software-gateway";
import type { CompanyCaller } from "@/lib/tc-account";
import { TcError, event, sendInvitations, tenderOf, upsertTender } from "@/lib/tc-gateway";
import { startWebAccount } from "@/lib/tc-link";
import { parseTender, type BidPayload } from "@/lib/tc-core";

export const TRIAL_DAYS = 30;

export interface WebContext {
  caller: CompanyCaller;
  companyName: string;
  memberName: string | null;
  /** true while the free trial runs (or the account has an installed program); false when it ended: the member can still read, not create or invite */
  mayWrite: boolean;
  trialEndsAt: string | null;
}

/** The member's company account for the web (created the first time), or why they cannot use it yet. */
export async function webContext(userId: string): Promise<WebContext> {
  await ensureSoftwareTables();
  const user = await db.user.findUnique({ where: { id: userId }, select: { name: true, tenderTrialStartedAt: true } });
  if (!user) throw new TcError(401, "NO_USER", "Please sign in.");
  const company = await db.memberCompany.findUnique({ where: { userId }, select: { companyName: true } });
  if (!company) throw new TcError(409, "NO_PROFILE", "Add your company profile first.");
  const accountId = await startWebAccount(userId, company.companyName);
  const tenantId = `web:${accountId}`;
  await db.$executeRawUnsafe(`INSERT INTO tc_account_tenants (tenant_id, account_id, linked_by) VALUES ($1, $2::uuid, 'web') ON CONFLICT (tenant_id) DO NOTHING`, tenantId, accountId);
  const t = await db.$queryRawUnsafe<{ tenant_id: string }[]>(`SELECT tenant_id FROM tc_account_tenants WHERE account_id = $1::uuid ORDER BY tenant_id`, accountId);
  const tenants = t.map((x) => x.tenant_id);
  const hasProgram = tenants.some((x) => !x.startsWith("web:"));
  const started = user.tenderTrialStartedAt;
  if (!started && !hasProgram) throw new TcError(409, "NO_TRIAL", "Start your free trial first.");
  const ends = started ? new Date(started.getTime() + TRIAL_DAYS * 86_400_000) : null;
  const trialRunning = !!ends && ends.getTime() > Date.now();
  const caller: CompanyCaller = {
    activationId: 0,
    licenceId: `web:${userId}`,
    product: "tender-connect",
    tenantId,
    trial: !hasProgram,
    licensee: company.companyName,
    features: [],
    machine: "web",
    installId: null,
    accountId,
    tenants,
  };
  return { caller, companyName: company.companyName, memberName: user.name, mayWrite: hasProgram || trialRunning, trialEndsAt: ends ? ends.toISOString() : null };
}

function needWrite(ctx: WebContext) {
  if (!ctx.mayWrite) throw new TcError(402, "TRIAL_ENDED", "Your free trial has ended. You can still read your tenders. Request a subscription to create tenders and invite contractors.");
}

// ---- directory search (company cards: name, place, trades; never an e-mail address)
export interface DirectoryHit {
  id: string; // dc-<n>, the id the invitation function takes
  name: string;
  type: string | null;
  city: string | null;
  state: string | null;
  trades: string[];
  reachable: boolean; // an e-mail address exists to send the invitation to
}

export async function searchDirectory(q: string, trade: string, state: string): Promise<DirectoryHit[]> {
  const exists = await db.$queryRawUnsafe<{ t: string | null }[]>(`SELECT to_regclass('directory_companies')::text AS t`);
  if (!exists[0]?.t) return [];
  const like = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await db.$queryRawUnsafe<{ id: number; name: string; type: string | null; city: string | null; state: string | null; trades: string[] | null; reachable: boolean }[]>(
    `SELECT id, name, type, city, state, trades, (email IS NOT NULL OR key LIKE 'member:%') AS reachable
       FROM directory_companies
      WHERE listed = TRUE
        AND ($1 = '' OR name ILIKE $2 OR city ILIKE $2)
        AND ($3 = '' OR array_to_string(trades, ' ') ILIKE $4)
        AND ($5 = '' OR state ILIKE $6)
      ORDER BY (email IS NOT NULL OR key LIKE 'member:%') DESC, name
      LIMIT 40`,
    q.trim(),
    like(q.trim()),
    trade.trim(),
    like(trade.trim()),
    state.trim(),
    like(state.trim()),
  );
  return rows.map((r) => ({ id: `dc-${r.id}`, name: r.name, type: r.type, city: r.city, state: r.state, trades: (r.trades ?? []).slice(0, 4), reachable: r.reachable }));
}

// ---- tenders
export interface WebTenderSummary {
  id: string;
  title: string;
  status: string;
  trade: string | null;
  location: string | null;
  dueAt: string | null;
  invited: number;
  answered: number;
  bids: number;
}

export async function listTenders(ctx: WebContext): Promise<WebTenderSummary[]> {
  const rows = await db.$queryRawUnsafe<
    { id: string; title: string; status: string; trade: string | null; location: string | null; due_at: Date | null; invited: bigint; answered: bigint; bids: bigint }[]
  >(
    `SELECT t.id::text, t.title, t.status, t.trade, t.location, t.due_at,
            (SELECT COUNT(*) FROM tc_invitations i WHERE i.tender_id = t.id) AS invited,
            (SELECT COUNT(*) FROM tc_invitations i WHERE i.tender_id = t.id AND i.answer IS NOT NULL) AS answered,
            (SELECT COUNT(DISTINCT b.invitation_id) FROM tc_bids b JOIN tc_invitations i ON i.id = b.invitation_id WHERE i.tender_id = t.id) AS bids
       FROM tc_tenders t WHERE t.account_id = $1::uuid ORDER BY t.updated_at DESC LIMIT 200`,
    ctx.caller.accountId,
  );
  return rows.map((r) => ({ id: r.id, title: r.title, status: r.status, trade: r.trade, location: r.location, dueAt: r.due_at ? r.due_at.toISOString() : null, invited: Number(r.invited), answered: Number(r.answered), bids: Number(r.bids) }));
}

export interface NewTender {
  title: string;
  projectName?: string;
  trade?: string;
  location?: string;
  description?: string;
  dueAt?: string;
  currency?: string;
}

/** Creates the tender (open) under the member's company account. Returns its id. */
export async function createTender(ctx: WebContext, input: NewTender): Promise<{ id: string }> {
  needWrite(ctx);
  const parsed = parseTender({
    title: input.title,
    projectName: input.projectName,
    trade: input.trade,
    location: input.location,
    description: input.description,
    dueAt: input.dueAt || null,
    currency: input.currency || "INR",
    inviterCompany: ctx.companyName,
    inviterName: ctx.memberName,
    bidForm: null,
    status: "open",
  });
  if (!parsed.ok) throw new TcError(400, "BAD_TENDER", parsed.error.replace("title is required", "Give the tender a title.").replace("dueAt is not a date", "The last date is not a valid date."));
  if (parsed.tender.dueAt && parsed.tender.dueAt.getTime() < Date.now()) throw new TcError(400, "BAD_DATE", "The last date to quote must be in the future.");
  const ref = `web-${randomUUID().slice(0, 12)}`;
  const { tenderId } = await upsertTender(ctx.caller, ref, parsed.tender);
  await event({ tenantId: ctx.caller.tenantId, actor: `member:${ctx.caller.licenceId}`, event: "web_tender_created", detail: ref });
  return { id: tenderId };
}

export interface WebInvitation {
  id: string;
  companyId: string;
  companyName: string;
  status: string;
  answer: string | null;
  viewedAt: string | null;
  bid: { revision: number; submittedAt: string; amount: number | null; leadTimeWeeks: number | null; notes: string | null } | null;
}

export interface WebTenderDetail {
  id: string;
  ref: string;
  title: string;
  status: string;
  projectName: string | null;
  trade: string | null;
  location: string | null;
  description: string | null;
  currency: string;
  dueAt: string | null;
  invitations: WebInvitation[];
}

export async function getTender(ctx: WebContext, id: string): Promise<WebTenderDetail | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const t = await db.$queryRawUnsafe<
    { id: string; local_ref: string; title: string; status: string; project_name: string | null; trade: string | null; location: string | null; description: string | null; currency: string; due_at: Date | null }[]
  >(`SELECT id::text, local_ref, title, status, project_name, trade, location, description, currency, due_at FROM tc_tenders WHERE id = $1::uuid AND account_id = $2::uuid`, id, ctx.caller.accountId);
  if (!t[0]) return null;
  const inv = await db.$queryRawUnsafe<{ id: string; company_key: string; company_name: string; status: string; answer: string | null; viewed_at: Date | null }[]>(
    `SELECT id::text, company_key, company_name, status, answer, viewed_at FROM tc_invitations WHERE tender_id = $1::uuid ORDER BY created_at`,
    id,
  );
  const invitations: WebInvitation[] = [];
  for (const i of inv) {
    const b = await db.$queryRawUnsafe<{ revision: number; payload: BidPayload; submitted_at: Date }[]>(
      `SELECT revision, payload, submitted_at FROM tc_bids WHERE invitation_id = $1::uuid ORDER BY revision DESC LIMIT 1`,
      i.id,
    );
    invitations.push({
      id: i.id,
      companyId: i.company_key,
      companyName: i.company_name,
      status: i.status,
      answer: i.answer,
      viewedAt: i.viewed_at ? i.viewed_at.toISOString() : null,
      bid: b[0] ? { revision: b[0].revision, submittedAt: b[0].submitted_at.toISOString(), amount: b[0].payload.is_bidding ? b[0].payload.base_bid : null, leadTimeWeeks: b[0].payload.lead_time_weeks ?? null, notes: b[0].payload.notes ?? null } : null,
    });
  }
  const r = t[0];
  return { id: r.id, ref: r.local_ref, title: r.title, status: r.status, projectName: r.project_name, trade: r.trade, location: r.location, description: r.description, currency: r.currency, dueAt: r.due_at ? r.due_at.toISOString() : null, invitations };
}

/** Sends the invitations (an e-mail with the link to the contractor portal) to directory companies. */
export async function inviteCompanies(ctx: WebContext, tenderId: string, companyIds: unknown) {
  needWrite(ctx);
  const row = await db.$queryRawUnsafe<{ local_ref: string }[]>(`SELECT local_ref FROM tc_tenders WHERE id = $1::uuid AND account_id = $2::uuid`, tenderId, ctx.caller.accountId);
  if (!row[0]) throw new TcError(404, "NO_TENDER", "Tender not found.");
  const tender = await tenderOf(ctx.caller, row[0].local_ref);
  return sendInvitations(ctx.caller, tender, companyIds);
}

export async function closeTender(ctx: WebContext, tenderId: string): Promise<void> {
  const n = await db.$executeRawUnsafe(`UPDATE tc_tenders SET status = 'closed', updated_at = now() WHERE id = $1::uuid AND account_id = $2::uuid AND status = 'open'`, tenderId, ctx.caller.accountId);
  if (!n) throw new TcError(404, "NO_TENDER", "Tender not found, or already closed.");
  await event({ tenantId: ctx.caller.tenantId, actor: `member:${ctx.caller.licenceId}`, event: "web_tender_closed", detail: tenderId });
}
