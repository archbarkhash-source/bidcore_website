// The website's tender admin: storage. Tenders live in `site_tenders` (the table the BidcoreAI software also writes to, see bidcoreai/backend/website_publish.py, whose
// schema is repeated here so the table exists even before the software has published anything). Rows the admin types get a source_key "admin:<uuid>" that the software never
// touches. Every change is written to `site_admin_audit`. Rules that need no database are in admin-tenders-core.ts.
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { ensureSchema } from "@/lib/schema-version";
import { allowedActions, mergeDetail, originOf, publishedAtOf, slugify, type Extra, type TenderInput } from "@/lib/admin-tenders-core";

const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS site_tenders (
     id              SERIAL PRIMARY KEY,
     source_key      TEXT NOT NULL UNIQUE,
     slug            TEXT NOT NULL UNIQUE,
     title           TEXT NOT NULL,
     reference_no    TEXT,
     organization    TEXT,
     category        TEXT,
     state           TEXT,
     city            TEXT,
     value_inr       DOUBLE PRECISION,
     summary         TEXT,
     closing_date    DATE,
     published_at    TIMESTAMPTZ,
     amended_at      TIMESTAMPTZ,
     amendment_count INTEGER NOT NULL DEFAULT 0,
     status          TEXT NOT NULL DEFAULT 'published',
     closed          BOOLEAN NOT NULL DEFAULT FALSE,
     submission_mode TEXT,
     notice_type     TEXT NOT NULL DEFAULT 'tender',
     detail          JSONB NOT NULL DEFAULT '{}'::jsonb,
     updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS site_tenders_status_closing ON site_tenders (status, closing_date)`,
  `CREATE TABLE IF NOT EXISTS site_admin_audit (
     id          BIGSERIAL PRIMARY KEY,
     at          TIMESTAMPTZ NOT NULL DEFAULT now(),
     admin_id    TEXT NOT NULL,
     action      TEXT NOT NULL,
     tender_id   INTEGER,
     before      JSONB,
     after       JSONB
   )`,
  `CREATE TABLE IF NOT EXISTS site_admin_login (
     id      BIGSERIAL PRIMARY KEY,
     at      TIMESTAMPTZ NOT NULL DEFAULT now(),
     ip_hash TEXT NOT NULL,
     ok      BOOLEAN NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS site_admin_login_at ON site_admin_login (at)`,
];

async function ensure() {
  await ensureSchema("admin_tenders", SCHEMA_SQL);
}

export class AdminError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const day = (d: Date | string | null): string | null => (d ? (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10)) : null);

export interface AdminTender {
  id: number;
  slug: string;
  title: string;
  reference_no: string | null;
  organization: string | null;
  category: string | null;
  state: string | null;
  city: string | null;
  value_inr: number | null;
  summary: string | null;
  closing_date: string | null;
  published_at: string | null;
  amendment_count: number;
  status: "published" | "draft" | "withdrawn";
  origin: "admin" | "software";
  actions: string[];
  detail: { official_url?: string; eligibility?: string; issuer_published_date?: string; clarification_deadline?: string; site_visit_date?: string; online_bid_date?: string; offline_bid_date?: string; opening_time?: string; closing_time?: string; etender_url?: string; bid_security?: string; required_documents?: string[]; tender_type?: string; contact_name?: string; contact_designation?: string; contact_email?: string; contact_phone?: string } & Extra;
}

const toAdmin = (r: Row): AdminTender => {
  const origin = originOf(String(r.source_key));
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    reference_no: r.reference_no,
    organization: r.organization,
    category: r.category,
    state: r.state,
    city: r.city,
    value_inr: r.value_inr,
    summary: r.summary,
    closing_date: day(r.closing_date),
    published_at: r.published_at ? new Date(r.published_at).toISOString() : null,
    amendment_count: r.amendment_count,
    status: r.status === "published" ? "published" : r.status === "draft" ? "draft" : "withdrawn",
    origin,
    actions: allowedActions(origin),
    detail: (r.detail ?? {}) as AdminTender["detail"],
  };
};

const COLS = `id, source_key, slug, title, reference_no, organization, category, state, city, value_inr, summary, closing_date, published_at, amendment_count, status, detail`;

async function audit(admin: string, action: string, id: number | null, before: unknown, after: unknown) {
  await db.$executeRawUnsafe(`INSERT INTO site_admin_audit (admin_id, action, tender_id, before, after) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb)`, admin, action, id, JSON.stringify(before ?? null), JSON.stringify(after ?? null));
}

/** A change made on another admin screen, written to the same log (the log's table is created here if it is not there yet). */
export async function adminAudit(admin: string, action: string, id: number | null, before: unknown, after: unknown) {
  await ensure();
  await audit(admin, action, id, before, after);
}

export async function listTenders(): Promise<AdminTender[]> {
  await ensure();
  return (await db.$queryRawUnsafe<Row[]>(`SELECT ${COLS} FROM site_tenders ORDER BY id DESC LIMIT 300`)).map(toAdmin);
}

async function get(id: number): Promise<Row> {
  const r = (await db.$queryRawUnsafe<Row[]>(`SELECT ${COLS} FROM site_tenders WHERE id = $1`, id))[0];
  if (!r) throw new AdminError(404, "NOT_FOUND", "No such tender.");
  return r;
}

const detailOf = (t: TenderInput) => {
  const d: Record<string, unknown> = {};
  if (t.official_url) d.official_url = t.official_url;
  if (t.eligibility) d.eligibility = t.eligibility;
  if (t.clarification_deadline) d.clarification_deadline = t.clarification_deadline;
  if (t.issuer_published_date) d.issuer_published_date = t.issuer_published_date;
  if (t.site_visit_date) d.site_visit_date = t.site_visit_date;
  if (t.online_bid_date) d.online_bid_date = t.online_bid_date;
  if (t.offline_bid_date) d.offline_bid_date = t.offline_bid_date;
  if (t.opening_time) d.opening_time = t.opening_time;
  if (t.closing_time) d.closing_time = t.closing_time;
  if (t.etender_url) d.etender_url = t.etender_url;
  if (t.bid_security) d.bid_security = t.bid_security;
  if (t.required_documents.length) d.required_documents = t.required_documents;
  if (t.tender_type) d.tender_type = t.tender_type;
  if (t.contact_name) d.contact_name = t.contact_name;
  if (t.contact_designation) d.contact_designation = t.contact_designation;
  if (t.contact_email) d.contact_email = t.contact_email;
  if (t.contact_phone) d.contact_phone = t.contact_phone;
  Object.assign(d, t.extra ?? {});
  return d;
};

/** Adds a tender. A draft is saved but not shown on the public pages until it is published (`setStatus(id, "published")`). */
export async function createTender(t: TenderInput, admin: string, status: "published" | "draft" = "published"): Promise<AdminTender> {
  await ensure();
  const base = slugify(t.title) || "tender";
  const slug = `${base}-${randomUUID().slice(0, 6)}`;
  const rows = await db.$queryRawUnsafe<Row[]>(
    `INSERT INTO site_tenders (source_key, slug, title, reference_no, organization, category, state, city, value_inr, summary, closing_date, published_at, status, submission_mode, notice_type, detail)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::date, COALESCE($13::timestamptz, now()), $14, 'external', 'tender', $12::jsonb) RETURNING ${COLS}`,
    `admin:${randomUUID()}`, slug, t.title, t.reference_no, t.organization, t.category, t.state, t.city, t.value_inr, t.summary, t.closing_date, JSON.stringify(detailOf(t)), publishedAtOf(t.published_date), status,
  );
  await audit(admin, status === "draft" ? "create_draft" : "create", rows[0].id, null, toAdmin(rows[0]));
  return toAdmin(rows[0]);
}

export async function updateTender(id: number, t: TenderInput, admin: string): Promise<AdminTender> {
  await ensure();
  const before = await get(id);
  const rows = await db.$queryRawUnsafe<Row[]>(
    `UPDATE site_tenders SET title = $2, reference_no = $3, organization = $4, category = $5, state = $6, city = $7, value_inr = $8, summary = $9, closing_date = $10::date,
       detail = $11::jsonb, published_at = COALESCE($12::timestamptz, published_at), amended_at = now(), amendment_count = amendment_count + 1, updated_at = now() WHERE id = $1 RETURNING ${COLS}`,
    id, t.title, t.reference_no, t.organization, t.category, t.state, t.city, t.value_inr, t.summary, t.closing_date, JSON.stringify(mergeDetail(before.detail, t)), publishedAtOf(t.published_date),
  );
  await audit(admin, "update", id, toAdmin(before), toAdmin(rows[0]));
  return toAdmin(rows[0]);
}

/** Hide a tender from the public pages (or show it again). Allowed for every tender; the software's own `push-all` may re-publish one of its own. */
export async function setStatus(id: number, status: "published" | "withdrawn", admin: string): Promise<AdminTender> {
  await ensure();
  const before = await get(id);
  const rows = await db.$queryRawUnsafe<Row[]>(`UPDATE site_tenders SET status = $2, updated_at = now() WHERE id = $1 RETURNING ${COLS}`, id, status);
  await audit(admin, status === "withdrawn" ? "withdraw" : before.status === "draft" ? "publish" : "restore", id, { status: before.status }, { status });
  return toAdmin(rows[0]);
}

export async function deleteTender(id: number, admin: string): Promise<void> {
  await ensure();
  const before = await get(id);
  await db.$executeRawUnsafe(`DELETE FROM site_tenders WHERE id = $1`, id);
  // The log keeps what was deleted (before), so a delete can be reviewed or the tender typed in again; the tender itself is gone from the website for good.
  await audit(admin, "delete", id, toAdmin(before), null);
}

export async function recentAudit(limit = 50) {
  await ensure();
  return db.$queryRawUnsafe<Row[]>(`SELECT id::int AS id, at, admin_id, action, tender_id FROM site_admin_audit ORDER BY id DESC LIMIT ${Math.min(Math.max(limit, 1), 200)}`);
}

// ---- sign-in attempts (counted from the table, so the limit holds across restarts and across the site's many server instances)
export async function loginThrottled(ipHash: string, perIp: number, inAll: number, minutes: number): Promise<boolean> {
  await ensure();
  const r = (await db.$queryRawUnsafe<{ ip: bigint; total: bigint }[]>(
    `SELECT COUNT(*) FILTER (WHERE ip_hash = $1) AS ip, COUNT(*) AS total FROM site_admin_login WHERE ok = FALSE AND at > now() - make_interval(mins => $2::int)`, ipHash, minutes))[0];
  return Number(r?.ip ?? 0) >= perIp || Number(r?.total ?? 0) >= inAll;
}

export async function recordLogin(ipHash: string, ok: boolean): Promise<void> {
  await ensure();
  await db.$executeRawUnsafe(`INSERT INTO site_admin_login (ip_hash, ok) VALUES ($1, $2)`, ipHash, ok);
  await db.$executeRawUnsafe(`DELETE FROM site_admin_login WHERE at < now() - interval '2 days'`);
}
