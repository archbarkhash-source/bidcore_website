// Tender award results: storage and queries. The admin adds and publishes them (admin/awards); the public pages read the published ones (award-results).
// Rules that need no database are in awards-core.ts. Every admin change is written to the site admin change log.
import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { ensureSchema } from "@/lib/schema-version";
import { AdminError, adminAudit } from "@/lib/admin-tenders";
import { awardSlug, type AwardInput, type AwardStatus, type Bid, type PublicAward } from "@/lib/awards-core";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS tender_awards (
     id SERIAL PRIMARY KEY,
     slug TEXT NOT NULL UNIQUE,
     title TEXT NOT NULL,
     reference_no TEXT,
     authority TEXT NOT NULL,
     state TEXT,
     city TEXT,
     category TEXT,
     awarded_to TEXT,
     company_slug TEXT,
     estimated_value BIGINT,
     award_value BIGINT,
     bidders INTEGER,
     award_date DATE,
     completion_period TEXT,
     source_url TEXT,
     summary TEXT,
     status TEXT NOT NULL DEFAULT 'draft',
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `ALTER TABLE tender_awards ADD COLUMN IF NOT EXISTS tender_type TEXT NOT NULL DEFAULT 'government'`,
  `ALTER TABLE tender_awards ADD COLUMN IF NOT EXISTS outcome TEXT NOT NULL DEFAULT 'awarded'`,
  `ALTER TABLE tender_awards ADD COLUMN IF NOT EXISTS bids JSONB NOT NULL DEFAULT '[]'::jsonb`,
  `ALTER TABLE tender_awards ALTER COLUMN awarded_to DROP NOT NULL`,
  `CREATE INDEX IF NOT EXISTS tender_awards_list ON tender_awards (status, award_date DESC, id DESC)`,
];
const ensure = () => ensureSchema("awards", SCHEMA);

interface Row {
  id: number;
  slug: string;
  title: string;
  reference_no: string | null;
  authority: string;
  state: string | null;
  city: string | null;
  category: string | null;
  awarded_to: string | null;
  company_slug: string | null;
  tender_type: string;
  outcome: string;
  bids: unknown;
  estimated_value: bigint | null;
  award_value: bigint | null;
  bidders: number | null;
  award_date: Date | null;
  completion_period: string | null;
  source_url: string | null;
  summary: string | null;
  status: string;
  updated_at: Date;
}

const COLS = `id, slug, title, reference_no, authority, state, city, category, awarded_to, company_slug, tender_type, outcome, bids, estimated_value, award_value, bidders, award_date, completion_period, source_url, summary, status, updated_at`;

const toAward = (r: Row): PublicAward => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  reference_no: r.reference_no,
  authority: r.authority,
  state: r.state,
  city: r.city,
  category: r.category,
  awarded_to: r.awarded_to,
  company_slug: r.company_slug,
  tender_type: r.tender_type === "private" ? "private" : "government",
  outcome: r.outcome === "l1" || r.outcome === "cancelled" ? r.outcome : "awarded",
  bids: Array.isArray(r.bids) ? (r.bids as Bid[]).filter((b) => b && typeof b.company === "string").map((b) => ({ company: b.company, amount: typeof b.amount === "number" ? b.amount : null })) : [],
  estimated_value: r.estimated_value === null ? null : Number(r.estimated_value),
  award_value: r.award_value === null ? null : Number(r.award_value),
  bidders: r.bidders,
  award_date: r.award_date ? r.award_date.toISOString().slice(0, 10) : null,
  completion_period: r.completion_period,
  source_url: r.source_url,
  summary: r.summary,
  status: r.status === "published" ? "published" : "draft",
  updated_at: r.updated_at.toISOString(),
});

export interface AwardFilter {
  q?: string;
  type?: string;
  state?: string;
  category?: string;
  page?: number;
}
const PAGE = 20;

function where(f: AwardFilter, published: boolean): { clause: string; params: unknown[] } {
  const c: string[] = [];
  const params: unknown[] = [];
  if (published) c.push(`status = 'published'`);
  if (f.state) c.push(`LOWER(state) = LOWER($${params.push(f.state.slice(0, 80))})`);
  if (f.type === "government" || f.type === "private") c.push(`tender_type = $${params.push(f.type)}`);
  if (f.category) c.push(`LOWER(category) = LOWER($${params.push(f.category.slice(0, 80))})`);
  const q = (f.q ?? "").trim().slice(0, 80);
  if (q) {
    const like = `%${q.replace(/[!%_]/g, (ch) => `!${ch}`)}%`;
    const p = `$${params.push(like)}`;
    c.push(`(title ILIKE ${p} ESCAPE '!' OR authority ILIKE ${p} ESCAPE '!' OR awarded_to ILIKE ${p} ESCAPE '!' OR reference_no ILIKE ${p} ESCAPE '!' OR city ILIKE ${p} ESCAPE '!' OR state ILIKE ${p} ESCAPE '!')`);
  }
  return { clause: c.length ? c.join(" AND ") : "TRUE", params };
}

/** The published awards, newest award date first, a page of 20. `ok: false` when the table cannot be read. */
export async function listAwards(f: AwardFilter, published = true): Promise<{ ok: true; items: PublicAward[]; total: number; page: number; pages: number } | { ok: false }> {
  try {
    await ensure();
    const { clause, params } = where(f, published);
    const page = Math.max(1, Math.floor(f.page ?? 1));
    const total = Number((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM tender_awards WHERE ${clause}`, ...params))[0]?.n ?? 0);
    const rows = await db.$queryRawUnsafe<Row[]>(`SELECT ${COLS} FROM tender_awards WHERE ${clause} ORDER BY award_date DESC NULLS LAST, id DESC LIMIT ${PAGE} OFFSET ${(page - 1) * PAGE}`, ...params);
    return { ok: true, items: rows.map(toAward), total, page, pages: Math.max(1, Math.ceil(total / PAGE)) };
  } catch {
    return { ok: false };
  }
}

/** The states and categories of the published awards, for the filters. */
export async function awardFacets(): Promise<{ states: string[]; categories: string[] }> {
  try {
    await ensure();
    const states = await db.$queryRawUnsafe<{ v: string }[]>(`SELECT DISTINCT state AS v FROM tender_awards WHERE status = 'published' AND state IS NOT NULL ORDER BY 1 LIMIT 100`);
    const categories = await db.$queryRawUnsafe<{ v: string }[]>(`SELECT DISTINCT category AS v FROM tender_awards WHERE status = 'published' AND category IS NOT NULL ORDER BY 1 LIMIT 100`);
    return { states: states.map((r) => r.v), categories: categories.map((r) => r.v) };
  } catch {
    return { states: [], categories: [] };
  }
}

/** One award by its address. `anyStatus` is for the admin's preview of a draft; the public pages never pass it. */
export async function awardBySlug(slug: string, anyStatus = false): Promise<PublicAward | null> {
  if (!/^[a-z0-9][a-z0-9-]{0,200}$/.test(slug)) return null;
  try {
    await ensure();
    const r = (await db.$queryRawUnsafe<Row[]>(`SELECT ${COLS} FROM tender_awards WHERE slug = $1${anyStatus ? "" : " AND status = 'published'"}`, slug))[0];
    return r ? toAward(r) : null;
  } catch {
    return null;
  }
}

/** The awards a company won, by its Bidcore profile address, for its page. */
export async function awardsOfCompany(companySlug: string, limit = 10): Promise<PublicAward[]> {
  try {
    await ensure();
    return (await db.$queryRawUnsafe<Row[]>(`SELECT ${COLS} FROM tender_awards WHERE status = 'published' AND company_slug = $1 ORDER BY award_date DESC NULLS LAST, id DESC LIMIT ${Math.min(50, limit)}`, companySlug)).map(toAward);
  } catch {
    return [];
  }
}

export async function awardsSitemap(): Promise<{ slug: string; updatedAt: Date }[]> {
  try {
    await ensure();
    return (await db.$queryRawUnsafe<{ slug: string; updated_at: Date }[]>(`SELECT slug, updated_at FROM tender_awards WHERE status = 'published' ORDER BY id DESC LIMIT 20000`)).map((r) => ({ slug: r.slug, updatedAt: new Date(r.updated_at) }));
  } catch {
    return [];
  }
}

// ---- admin ----

export async function adminAwards(f: AwardFilter & { status?: string }): Promise<{ items: PublicAward[]; total: number; counts: Record<AwardStatus, number> }> {
  await ensure();
  const { clause, params } = where(f, false);
  const st = f.status === "draft" || f.status === "published" ? ` AND status = $${params.push(f.status)}` : "";
  const rows = await db.$queryRawUnsafe<Row[]>(`SELECT ${COLS} FROM tender_awards WHERE ${clause}${st} ORDER BY id DESC LIMIT 200`, ...params);
  const tally = await db.$queryRawUnsafe<{ status: string; n: bigint }[]>(`SELECT status, COUNT(*) AS n FROM tender_awards GROUP BY status`);
  const counts: Record<AwardStatus, number> = { draft: 0, published: 0 };
  for (const t of tally) if (t.status === "draft" || t.status === "published") counts[t.status] = Number(t.n);
  return { items: rows.map(toAward), total: rows.length, counts };
}

async function uniqueSlug(a: Pick<AwardInput, "title" | "city" | "state">, exceptId?: number): Promise<string> {
  let slug = awardSlug(a);
  const taken = async (s: string) => (await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM tender_awards WHERE slug = $1 AND id <> $2`, s, exceptId ?? 0)).length > 0;
  if (await taken(slug)) slug = awardSlug(a, randomUUID().slice(0, 4));
  return slug;
}

const values = (a: AwardInput) => [JSON.stringify(a.bids), a.tender_type, a.outcome, a.title, a.reference_no, a.authority, a.state, a.city, a.category, a.awarded_to, a.company_slug, a.estimated_value, a.award_value, a.bidders, a.award_date, a.completion_period, a.source_url, a.summary];

/** Saved as a draft; the admin publishes it when it is ready. */
export async function createAward(a: AwardInput, admin: string): Promise<PublicAward> {
  await ensure();
  const slug = await uniqueSlug(a);
  const rows = await db.$queryRawUnsafe<Row[]>(
    `INSERT INTO tender_awards (slug, bids, tender_type, outcome, title, reference_no, authority, state, city, category, awarded_to, company_slug, estimated_value, award_value, bidders, award_date, completion_period, source_url, summary)
     VALUES ($1, $2::jsonb, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16::date, $17, $18, $19) RETURNING ${COLS}`,
    slug,
    ...values(a),
  );
  await adminAudit(admin, "award_add", null, null, { id: rows[0].id, title: rows[0].title });
  return toAward(rows[0]);
}

export async function updateAward(id: number, a: AwardInput, admin: string): Promise<PublicAward> {
  await ensure();
  const before = (await db.$queryRawUnsafe<Row[]>(`SELECT ${COLS} FROM tender_awards WHERE id = $1`, id))[0];
  if (!before) throw new AdminError(404, "NOT_FOUND", "That award no longer exists.");
  const rows = await db.$queryRawUnsafe<Row[]>(
    `UPDATE tender_awards SET bids = $2::jsonb, tender_type = $3, outcome = $4, title = $5, reference_no = $6, authority = $7, state = $8, city = $9, category = $10, awarded_to = $11, company_slug = $12,
       estimated_value = $13, award_value = $14, bidders = $15, award_date = $16::date, completion_period = $17, source_url = $18, summary = $19, updated_at = now() WHERE id = $1 RETURNING ${COLS}`,
    id,
    ...values(a),
  );
  await adminAudit(admin, "award_update", null, toAward(before), toAward(rows[0]));
  return toAward(rows[0]);
}

export async function setAwardStatus(id: number, status: string, admin: string): Promise<void> {
  if (status !== "draft" && status !== "published") throw new AdminError(400, "BAD_STATUS", "Unknown status.");
  await ensure();
  const n = await db.$executeRawUnsafe(`UPDATE tender_awards SET status = $2, updated_at = now() WHERE id = $1`, id, status);
  if (!n) throw new AdminError(404, "NOT_FOUND", "That award no longer exists.");
  await adminAudit(admin, status === "published" ? "award_publish" : "award_unpublish", null, null, { id });
}

export async function deleteAward(id: number, admin: string): Promise<void> {
  await ensure();
  const before = (await db.$queryRawUnsafe<Row[]>(`SELECT ${COLS} FROM tender_awards WHERE id = $1`, id))[0];
  if (!before) throw new AdminError(404, "NOT_FOUND", "That award no longer exists.");
  await db.$executeRawUnsafe(`DELETE FROM tender_awards WHERE id = $1`, id);
  await adminAudit(admin, "award_delete", null, toAward(before), null);
}
