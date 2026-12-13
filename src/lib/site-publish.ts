import "server-only";
// Storage for a tender published from the installed program (rules in site-publish-core.ts). Rows are `site_tenders` rows whose source_key names the company account, so
// every read and change below is limited to the caller's own rows. A row the website admin withdrew stays withdrawn: only a withdrawal made by the owner can be undone by it.
import { db } from "@/lib/db";
import { ensureSchema } from "@/lib/schema-version";
import { LIVE_LIMIT, keyPrefixOf, slugOf, sourceKeyOf, type PublicationRow } from "@/lib/site-publish-core";

const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS site_tenders (
     id SERIAL PRIMARY KEY, source_key TEXT NOT NULL UNIQUE, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, reference_no TEXT, organization TEXT, category TEXT, state TEXT, city TEXT,
     value_inr DOUBLE PRECISION, summary TEXT, closing_date DATE, published_at TIMESTAMPTZ, amended_at TIMESTAMPTZ, amendment_count INTEGER NOT NULL DEFAULT 0,
     status TEXT NOT NULL DEFAULT 'published', closed BOOLEAN NOT NULL DEFAULT FALSE, submission_mode TEXT, notice_type TEXT NOT NULL DEFAULT 'tender',
     detail JSONB NOT NULL DEFAULT '{}'::jsonb, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS site_tenders_status_closing ON site_tenders (status, closing_date)`,
];

export class PublishError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}
export interface Who {
  accountId: string;
  computer: string; // the program's install id (or machine id)
  trial: boolean;
  licensee: string | null;
}
export interface PageState {
  online: boolean;
  slug: string | null;
  url: string | null;
}
const urlOf = (slug: string) => `https://www.bidcore.in/tenders/${encodeURIComponent(slug)}`;

export async function publishFromProgram(who: Who, localId: string, row: PublicationRow): Promise<PageState> {
  await ensureSchema("site_publish", SCHEMA_SQL);
  const key = sourceKeyOf(who.accountId, who.computer, localId);
  const have = (await db.$queryRawUnsafe<{ status: string; owner_withdrew: boolean }[]>(`SELECT status, (detail->>'withdrawn_by') = 'owner' AS owner_withdrew FROM site_tenders WHERE source_key = $1`, key))[0];
  if (have && have.status !== "published" && !have.owner_withdrew) throw new PublishError(403, "TAKEN_DOWN", "Bidcore.in has taken this tender off the website. Contact Bidcore to have it shown again.");
  if (!have || have.status !== "published") {
    const live = Number((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM site_tenders WHERE status = 'published' AND source_key LIKE $1`, `${keyPrefixOf(who.accountId)}%`))[0]?.n ?? 0);
    const cap = who.trial ? LIVE_LIMIT.trial : LIVE_LIMIT.licensed;
    if (live >= cap) throw new PublishError(403, "LIMIT", who.trial ? `A trial can keep ${cap} tenders on Bidcore.in at once. Withdraw one, or buy a licence.` : `Up to ${cap} tenders can be on Bidcore.in at once. Withdraw one first.`);
  }
  const detail = { ...row.detail, publisher: who.licensee ?? null };
  const slug = slugOf(row.title, key);
  const r = await db.$queryRawUnsafe<{ slug: string }[]>(
    `INSERT INTO site_tenders (source_key, slug, title, reference_no, organization, category, state, city, value_inr, summary, closing_date, published_at, amended_at, amendment_count, status, closed, submission_mode, notice_type, detail)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::date, COALESCE($12::timestamptz, now()), $13::timestamptz, $14, 'published', $15, $16, $17, $18::jsonb)
     ON CONFLICT (source_key) DO UPDATE SET title = EXCLUDED.title, reference_no = EXCLUDED.reference_no, organization = EXCLUDED.organization, category = EXCLUDED.category, state = EXCLUDED.state,
       city = EXCLUDED.city, value_inr = EXCLUDED.value_inr, summary = EXCLUDED.summary, closing_date = EXCLUDED.closing_date, published_at = COALESCE(EXCLUDED.published_at, site_tenders.published_at),
       amended_at = EXCLUDED.amended_at, amendment_count = EXCLUDED.amendment_count, status = 'published', closed = EXCLUDED.closed, submission_mode = EXCLUDED.submission_mode,
       notice_type = EXCLUDED.notice_type, detail = EXCLUDED.detail, updated_at = now()
     RETURNING slug`,
    key, slug, row.title, row.reference_no, row.organization, row.category, row.state, row.city, row.value_inr, row.summary, row.closing_date, row.published_at, row.amended_at,
    row.amendment_count, row.closed, row.submission_mode, row.notice_type, JSON.stringify(detail),
  );
  return { online: true, slug: r[0].slug, url: urlOf(r[0].slug) };
}

export async function stateFromProgram(who: Who, localId: string): Promise<PageState> {
  await ensureSchema("site_publish", SCHEMA_SQL);
  const r = await db.$queryRawUnsafe<{ slug: string; status: string }[]>(`SELECT slug, status FROM site_tenders WHERE source_key = $1`, sourceKeyOf(who.accountId, who.computer, localId));
  return r[0]?.status === "published" ? { online: true, slug: r[0].slug, url: urlOf(r[0].slug) } : { online: false, slug: null, url: null };
}

/** Take the caller's own tender off the website (the row stays, so a link stops working but nothing is lost). A tender never sent is simply not online. */
export async function withdrawFromProgram(who: Who, localId: string): Promise<PageState> {
  await ensureSchema("site_publish", SCHEMA_SQL);
  await db.$executeRawUnsafe(
    `UPDATE site_tenders SET status = 'withdrawn', detail = detail || '{"withdrawn_by":"owner"}'::jsonb, updated_at = now() WHERE source_key = $1 AND status = 'published'`,
    sourceKeyOf(who.accountId, who.computer, localId),
  );
  return { online: false, slug: null, url: null };
}
