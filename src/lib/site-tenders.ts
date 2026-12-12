import "server-only";
import { db } from "@/lib/db";
import type { ApiResult, Page, Tender } from "@/lib/bidcore-api";
import { effectiveSort, rupees, type Sort } from "@/lib/tender-search";
import { EXTRA_KEYS, type Extra } from "@/lib/admin-tenders-core";
import { opportunityKind, type OpportunityKind } from "@/lib/opportunity-kind";

// Public tenders shown on bidcore.in. They are published from the BidcoreAI software running on a local machine, which writes each one straight into this site's
// own Postgres (Neon) table `site_tenders` (backend/website_publish.py) - there is no backend server for the website to call. Same function names and result shapes
// as the old public API client, so the pages did not have to change how they use them.

interface Row {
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
  closing_date: Date | null;
  published_at: Date | null;
  amended_at: Date | null;
  amendment_count: number;
  submission_mode: string | null;
  is_open: boolean;
  detail: Record<string, unknown> | null;
}

const day = (d: Date | null): string | null => (d ? d.toISOString().slice(0, 10) : null);
const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);

function toTender(r: Row, detail: boolean): Tender {
  const base: Tender = {
    id: r.id,
    slug: r.slug,
    title: r.title,
    reference_no: r.reference_no,
    organization: r.organization,
    category: r.category,
    state: r.state,
    city: r.city,
    location: [r.city, r.state].filter(Boolean).join(", ") || null,
    value_inr: r.value_inr,
    summary: detail ? r.summary : (r.summary ?? "").slice(0, 400) || null,
    published_at: iso(r.published_at), // the day it went up on bidcore.in
    issuer_published_date: ((r.detail ?? {}) as Record<string, unknown>).issuer_published_date as string | undefined ?? null, // the date the government / issuer published it
    closing_date: day(r.closing_date),
    status: r.is_open ? "open" : "closed",
    submission_mode: r.submission_mode === "external" ? "external" : "bidcore",
    amended_at: iso(r.amended_at),
    amendment_count: r.amendment_count,
  };
  if (!detail) return base;
  const d = (r.detail ?? {}) as Record<string, unknown>;
  return {
    ...base,
    eligibility: (d.eligibility as string) ?? null,
    clarification_deadline: (d.clarification_deadline as string) ?? null,
    site_visit_date: (d.site_visit_date as string) ?? null,
    online_bid_date: (d.online_bid_date as string) ?? null,
    offline_bid_date: (d.offline_bid_date as string) ?? null,
    opening_time: (d.opening_time as string) ?? null,
    closing_time: (d.closing_time as string) ?? null,
    etender_url: (d.etender_url as string) ?? null,
    bid_security: (d.bid_security as string) ?? null,
    official_url: (d.official_url as string) ?? null,
    required_documents: Array.isArray(d.required_documents) ? (d.required_documents as string[]) : [],
    documents: [], // files are not hosted by the website; see backend/website_publish.py
    bid_form: (d.bid_form as Tender["bid_form"]) ?? null,
    more: Object.fromEntries(EXTRA_KEYS.filter((k) => typeof d[k] === "string" || typeof d[k] === "number").map((k) => [k, d[k]])) as Extra,
  };
}

// "Today" is the calendar day in India, not the database's own (UTC) day, so a tender closes at the end of its closing day in India and the card's days left agree with it.
const TODAY = "(now() AT TIME ZONE 'Asia/Kolkata')::date";

const COLUMNS = `id, slug, title, reference_no, organization, category, state, city, value_inr, summary, closing_date, published_at, amended_at, amendment_count, submission_mode,
  (NOT closed AND (closing_date IS NULL OR closing_date >= ${TODAY})) AS is_open, detail`;

const keywordList = (raw?: string): string[] => {
  const out: string[] = [];
  for (const part of (raw ?? "").split(/[,;\n]+/)) {
    const k = part.trim().slice(0, 40);
    if (k && !out.some((x) => x.toLowerCase() === k.toLowerCase())) out.push(k);
  }
  return out.slice(0, 10);
};

type KindRow = { id: number; source_key: string; organization: string | null; etender_url: string | null; official_url: string | null; tender_type: string | null };

/** Government or private for every published tender (see opportunity-kind.ts: one rule for the filter, its counts and the homepage). `extra` is a fixed SQL condition, never user input. */
export async function getTenderKinds(extra = ""): Promise<Map<number, OpportunityKind>> {
  const rows = await db.$queryRawUnsafe<KindRow[]>(
    `SELECT id, source_key, organization, detail->>'etender_url' AS etender_url, detail->>'official_url' AS official_url, detail->>'tender_type' AS tender_type FROM site_tenders WHERE status = 'published'${extra}`,
  );
  return new Map(
    rows.map((r) => [r.id, opportunityKind({ sourceKey: r.source_key, organization: r.organization, etenderUrl: r.etender_url, officialUrl: r.official_url, declared: r.tender_type })]),
  );
}

export async function getTenders(params?: Record<string, string | undefined>): Promise<ApiResult<Page<Tender>>> {
  const p = params ?? {};
  const page = Math.max(1, Number(p.page) || 1);
  const size = Math.min(50, Math.max(1, Number(p.page_size) || 20));
  const where: string[] = ["status = 'published'"];
  const args: unknown[] = [];
  const add = (sql: string, value: unknown) => {
    args.push(value);
    where.push(sql.replaceAll("?", `$${args.length}`));
  };
  const open = `(NOT closed AND (closing_date IS NULL OR closing_date >= ${TODAY}))`;
  const status = p.status ?? "open";
  if (status === "open") where.push(open);
  else if (status === "closed") where.push(`NOT ${open}`);
  if (p.state) add("LOWER(state) = LOWER(?)", p.state);
  if (p.city) add("city ILIKE ?", `%${p.city.trim().slice(0, 60)}%`);
  if (p.organization) add("organization ILIKE ?", `%${p.organization.slice(0, 100)}%`);
  if (p.category) add("LOWER(category) = LOWER(?)", p.category);
  const min = rupees(p.value_min);
  const max = rupees(p.value_max);
  if (min !== undefined) add("value_inr >= ?", min);
  if (max !== undefined) add("value_inr <= ?", max);
  if (p.closing_within_days && !Number.isNaN(Number(p.closing_within_days))) {
    where.push(`closing_date >= ${TODAY} AND closing_date <= ${TODAY} + ${Math.min(365, Math.max(0, Math.floor(Number(p.closing_within_days))))}::int`);
  }
  const score: string[] = []; // best match: a word in the title counts for more than one in the organisation or category
  const rank = (n: string) => score.push(`(CASE WHEN title ILIKE ${n} THEN 3 ELSE 0 END + CASE WHEN organization ILIKE ${n} OR category ILIKE ${n} THEN 1 ELSE 0 END)`);
  for (const term of (p.q ?? "").trim().slice(0, 100).split(/\s+/).filter(Boolean)) {
    args.push(`%${term}%`);
    const n = `$${args.length}`;
    rank(n);
    where.push(`(title ILIKE ${n} OR reference_no ILIKE ${n} OR organization ILIKE ${n} OR category ILIKE ${n} OR summary ILIKE ${n} OR city ILIKE ${n} OR state ILIKE ${n} OR detail->>'eligibility' ILIKE ${n})`);
  }
  const kws = keywordList(p.keywords);
  if (kws.length) {
    const ors = kws.map((k) => {
      args.push(`%${k}%`);
      const n = `$${args.length}`;
      rank(n);
      return `(title ILIKE ${n} OR summary ILIKE ${n} OR category ILIKE ${n} OR organization ILIKE ${n} OR detail->>'eligibility' ILIKE ${n})`;
    });
    where.push(`(${ors.join(" OR ")})`);
  }
  const newest = "published_at DESC NULLS LAST, id DESC";
  const orders: Record<Sort, string> = {
    newest,
    closing_soon: "closing_date IS NULL, closing_date ASC, id DESC",
    value_high: "value_inr DESC NULLS LAST, id DESC",
    value_low: "value_inr ASC NULLS LAST, id DESC",
    relevance: score.length ? `(${score.join(" + ")}) DESC, ${newest}` : newest,
  };
  const order = orders[effectiveSort(p)];
  try {
    if (p.type === "government" || p.type === "psu" || p.type === "private") {
      const ids = [...(await getTenderKinds())].filter(([, kind]) => kind === p.type).map(([id]) => Number(id)).filter(Number.isInteger);
      where.push(ids.length ? `id IN (${ids.join(",")})` : "FALSE");
    }
    const clause = where.join(" AND ");
    const total = Number((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM site_tenders WHERE ${clause}`, ...args))[0]?.n ?? 0);
    const rows = await db.$queryRawUnsafe<Row[]>(`SELECT ${COLUMNS} FROM site_tenders WHERE ${clause} ORDER BY ${order} LIMIT ${size} OFFSET ${(page - 1) * size}`, ...args);
    return { ok: true, data: { items: rows.map((r) => toTender(r, false)), total, page, page_size: size, pages: Math.max(1, Math.ceil(total / size)) } };
  } catch {
    return { ok: false, status: 0 }; // nothing has been published yet (no table), or the database is unreachable
  }
}

export interface TenderFacets {
  categories: string[];
  organizations: string[];
  cities: string[];
  /** How many tenders of the chosen status each category / state has. */
  categoryCounts: Record<string, number>;
  stateCounts: Record<string, number>;
  typeCounts: Record<string, number>;
}

/** The categories, organisations and places published tenders actually have, so the filters on /tenders offer real choices (including ones typed in the admin). */
export async function getTenderFacets(status = "open"): Promise<TenderFacets> {
  const open = `(NOT closed AND (closing_date IS NULL OR closing_date >= ${TODAY}))`;
  const inStatus = status === "open" ? ` AND ${open}` : status === "closed" ? ` AND NOT ${open}` : "";
  const distinct = (col: "category" | "organization" | "city") =>
    db.$queryRawUnsafe<{ v: string }[]>(`SELECT DISTINCT TRIM(${col}) AS v FROM site_tenders WHERE status = 'published' AND TRIM(COALESCE(${col}, '')) <> '' ORDER BY 1 LIMIT 300`);
  const counts = async (col: "category" | "state") => {
    const rows = await db.$queryRawUnsafe<{ v: string; n: bigint }[]>(
      `SELECT TRIM(${col}) AS v, COUNT(*) AS n FROM site_tenders WHERE status = 'published' AND TRIM(COALESCE(${col}, '')) <> ''${inStatus} GROUP BY 1`,
    );
    return Object.fromEntries(rows.map((r) => [r.v, Number(r.n)]));
  };
  try {
    const [c, o, city, categoryCounts, stateCounts, kinds] = await Promise.all([distinct("category"), distinct("organization"), distinct("city"), counts("category"), counts("state"), getTenderKinds(inStatus)]);
    const typeCounts: Record<string, number> = {};
    for (const kind of kinds.values()) if (kind) typeCounts[kind] = (typeCounts[kind] ?? 0) + 1;
    return { categories: c.map((r) => r.v), organizations: o.map((r) => r.v), cities: city.map((r) => r.v), categoryCounts, stateCounts, typeCounts };
  } catch {
    return { categories: [], organizations: [], cities: [], categoryCounts: {}, stateCounts: {}, typeCounts: {} };
  }
}

/** One tender by its address. `anyStatus` is for the admin's preview of a draft or a withdrawn tender; the public pages never pass it. */
export async function getTender(slug: string, anyStatus = false): Promise<ApiResult<Tender & { canonical_slug: string }>> {
  try {
    const rows = await db.$queryRawUnsafe<Row[]>(`SELECT ${COLUMNS} FROM site_tenders WHERE slug = $1${anyStatus ? "" : " AND status = 'published'"} LIMIT 1`, slug);
    return rows[0] ? { ok: true, data: { ...toTender(rows[0], true), canonical_slug: rows[0].slug } } : { ok: false, status: 404 };
  } catch {
    return { ok: false, status: 0 };
  }
}

export async function getTenderSitemap(): Promise<ApiResult<{ items: { slug: string; lastmod: string | null; status: string }[] }>> {
  try {
    const rows = await db.$queryRawUnsafe<Row[]>(`SELECT ${COLUMNS} FROM site_tenders WHERE status = 'published' ORDER BY id DESC LIMIT 5000`);
    return { ok: true, data: { items: rows.map((r) => ({ slug: r.slug, lastmod: iso(r.amended_at ?? r.published_at), status: r.is_open ? "open" : "closed" })) } };
  } catch {
    return { ok: false, status: 0 };
  }
}
