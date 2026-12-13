import "server-only";
// Invitations RECEIVED, for the installed Tender Connect program: the tender invitations addressed to the directory company (or companies) that the caller's company account IS
// (tc_account_company: linked when a member joins the account with their own listed company, or by the Bidcore admin). Same tables as the invitation portal (tc_invitations,
// tc_tenders, tc_files, tc_bids): nothing is copied. A company sees only invitations addressed to its own directory company; never an e-mail address, a link token or another
// bidder's quotation. Read only: answering and quoting is still done in the invitation link of the e-mail.
import { db } from "@/lib/db";
import { ensureSoftwareTables } from "@/lib/software-gateway";
import type { CompanyCaller } from "@/lib/tc-account";
import { chunkBytes, fileById, tenderFiles } from "@/lib/tc-gateway";
import { RECEIVED_PAGE, UUID, encodeReceivedCursor, type ReceivedCursor } from "@/lib/tc-received-core";

export { decodeReceivedCursor, RECEIVED_PAGE } from "@/lib/tc-received-core";

const SQL_MY_COMPANIES = `SELECT 'dc-' || d.id::text FROM tc_account_company c JOIN directory_companies d ON d.key = c.company_key WHERE c.account_id = $1::uuid`;

interface Row {
  id: string;
  company_key: string;
  company_name: string;
  status: string;
  answer: string | null;
  answered_at: Date | null;
  viewed_at: Date | null;
  created_at: Date;
  expires_at: Date;
  updated_at_text: string;
  tender_id: string;
  title: string;
  package_number: string | null;
  project_name: string | null;
  trade: string | null;
  location: string | null;
  description: string | null;
  inviter_company: string;
  inviter_name: string | null;
  currency: string;
  due_at: Date | null;
  bid_form: unknown;
  tender_status: string;
  bids: number;
  last_bid_at: Date | null;
}

/** Invitations of the caller's company that are new or changed after `cursor` (oldest change first), each with the tender's details, documents and history. */
export async function receivedInvitations(caller: CompanyCaller, cursor: ReceivedCursor | null, limit = RECEIVED_PAGE) {
  await ensureSoftwareTables();
  const size = Math.min(Math.max(limit, 1), RECEIVED_PAGE);
  const rows = await db.$queryRawUnsafe<Row[]>(
    `SELECT i.id::text, i.company_key, i.company_name, i.status, i.answer, i.answered_at, i.viewed_at, i.created_at, i.expires_at,
            to_char(i.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS updated_at_text,
            t.id::text AS tender_id, t.title, t.package_number, t.project_name, t.trade, t.location, t.description, t.inviter_company, t.inviter_name, t.currency, t.due_at, t.bid_form,
            t.status AS tender_status,
            (SELECT COUNT(*)::int FROM tc_bids b WHERE b.invitation_id = i.id) AS bids,
            (SELECT MAX(b.submitted_at) FROM tc_bids b WHERE b.invitation_id = i.id) AS last_bid_at
       FROM tc_invitations i JOIN tc_tenders t ON t.id = i.tender_id
      WHERE i.company_key IN (${SQL_MY_COMPANIES}) AND i.status <> 'pending'
        AND ($2::timestamptz IS NULL OR (i.updated_at, i.id) > ($2::timestamptz, $3::uuid))
      ORDER BY i.updated_at, i.id
      LIMIT ${size + 1}`,
    caller.accountId,
    cursor?.at ?? null,
    cursor?.id ?? "00000000-0000-0000-0000-000000000000",
  );
  const more = rows.length > size;
  const page = rows.slice(0, size);
  const items = [];
  for (const r of page) {
    const files = await tenderFiles(r.tender_id);
    items.push({
      invitationId: r.id,
      companyId: r.company_key,
      companyName: r.company_name,
      status: r.status,
      answer: r.answer,
      answeredAt: r.answered_at,
      viewedAt: r.viewed_at,
      receivedAt: r.created_at,
      expiresAt: r.expires_at,
      bids: r.bids,
      lastBidAt: r.last_bid_at,
      tender: {
        id: r.tender_id,
        title: r.title,
        packageNumber: r.package_number,
        project: r.project_name,
        trade: r.trade,
        location: r.location,
        description: r.description,
        inviterCompany: r.inviter_company,
        inviterName: r.inviter_name,
        currency: r.currency,
        dueAt: r.due_at,
        status: r.tender_status,
        bidForm: r.bid_form,
        files: files.map((f) => ({ id: f.id, name: f.name, mime: f.mime, size: Number(f.size), sha256: f.sha256, chunks: f.chunks })),
      },
      portalUrl: "https://www.bidcore.in/invite",
    });
  }
  const last = page[page.length - 1];
  return { items, cursor: last ? encodeReceivedCursor({ at: last.updated_at_text, id: last.id }) : cursor ? encodeReceivedCursor(cursor) : null, more };
}

/** One piece (at most 4 MB) of a tender document of an invitation addressed to the caller's company. null = not found or not theirs (never says which). */
export async function receivedFileChunk(caller: CompanyCaller, invitationId: string, fileId: string, idx: number): Promise<Buffer | null> {
  if (!UUID.test(invitationId) || !UUID.test(fileId) || !Number.isInteger(idx) || idx < 0) return null;
  const ok = await db.$queryRawUnsafe<{ tender_id: string }[]>(
    `SELECT i.tender_id::text FROM tc_invitations i WHERE i.id = $1::uuid AND i.status <> 'pending' AND i.company_key IN (${SQL_MY_COMPANIES})`,
    invitationId,
    caller.accountId,
  );
  if (!ok[0]) return null;
  const f = await fileById(fileId);
  if (!f || f.tender_id !== ok[0].tender_id || f.owner !== "inviter" || f.status !== "ready" || idx >= f.chunks) return null;
  return chunkBytes(fileId, idx);
}
