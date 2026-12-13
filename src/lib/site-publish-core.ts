// A public tender published from the installed Tender Connect program (POST /api/software/my-tenders). Pure rules, no database: what is accepted, how it is cut down to
// the public whitelist, and the keys that make a row belong to ONE company account. The row lands in the same `site_tenders` table the website pages read.
import { createHash } from "node:crypto";
import { slugify } from "@/lib/admin-tenders-core";

/** How many of a company's tenders may be live on bidcore.in at once. */
export const LIVE_LIMIT = { licensed: 200, trial: 5 };
export const PUBLISH_HOURLY_LIMIT = 60;
const DETAIL_MAX_BYTES = 60_000;

export interface PublicationRow {
  title: string;
  reference_no: string | null;
  organization: string | null;
  category: string | null;
  state: string | null;
  city: string | null;
  value_inr: number | null;
  summary: string | null;
  closing_date: string | null; // YYYY-MM-DD
  published_at: string | null; // ISO
  amended_at: string | null;
  amendment_count: number;
  closed: boolean;
  submission_mode: "bidcore" | "external";
  notice_type: string;
  detail: Record<string, unknown>;
}
export type Parsed = { ok: true; row: PublicationRow } | { ok: false; message: string };

const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const text = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.replace(/\u0000/g, "").trim();
  return t ? t.slice(0, max) : null;
};
const day = (v: unknown): string | null => {
  const m = typeof v === "string" ? /^(\d{4})-(\d{2})-(\d{2})/.exec(v) : null;
  if (!m) return null;
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== `${m[1]}-${m[2]}-${m[3]}` ? null : `${m[1]}-${m[2]}-${m[3]}`;
};
const instant = (v: unknown): string | null => {
  if (typeof v !== "string" || v.length > 40) return null;
  const d = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(v) ? v : `${v}Z`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};
const web = (v: unknown): string | null => {
  const t = text(v, 500);
  if (!t) return null;
  try {
    const u = new URL(t);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
};

const TEXT_DETAIL: Record<string, number> = {
  eligibility: 8000, clarification_deadline: 40, site_visit_date: 40, online_bid_date: 40, offline_bid_date: 40, opening_time: 40, closing_time: 40, bid_security: 300, issuer_published_date: 40,
};
const URL_DETAIL = ["etender_url", "official_url"];

/** The local id a program sends for one of its tenders. */
export const localIdOk = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v);

export function parsePublication(body: unknown): Parsed {
  const b = obj(body);
  if (!b) return { ok: false, message: "The tender is missing." };
  const title = text(b.title, 200);
  if (!title) return { ok: false, message: "A tender needs a title." };
  let value: number | null = null;
  if (b.value_inr !== null && b.value_inr !== undefined) {
    if (typeof b.value_inr !== "number" || !Number.isFinite(b.value_inr) || b.value_inr < 0 || b.value_inr > 1e13) return { ok: false, message: "The tender value is not valid." };
    value = b.value_inr;
  }
  const detail: Record<string, unknown> = {};
  for (const [k, max] of Object.entries(TEXT_DETAIL)) {
    const t = text(b[k], max);
    if (t) detail[k] = t;
  }
  for (const k of URL_DETAIL) {
    const u = web(b[k]);
    if (u) detail[k] = u;
  }
  if (Array.isArray(b.required_documents)) {
    const list = b.required_documents.map((x) => text(x, 300)).filter((x): x is string => !!x).slice(0, 100);
    if (list.length) detail.required_documents = list;
  }
  if (Array.isArray(b.documents)) {
    // names only: the website stores no files, and a link into someone's computer would be useless (and a way to point visitors anywhere)
    const list = b.documents.map((d) => ({ name: text(obj(d)?.name, 200), type: text(obj(d)?.type, 40) })).filter((d) => d.name).slice(0, 60);
    if (list.length) detail.documents = list;
  }
  const form = obj(b.bid_form);
  if (form) detail.bid_form = form;
  if (JSON.stringify(detail).length > DETAIL_MAX_BYTES) return { ok: false, message: "The tender is too large to publish. Shorten the description or the bid form." };
  const mode = b.submission_mode === "external" ? "external" : "bidcore";
  return {
    ok: true,
    row: {
      title,
      reference_no: text(b.reference_no, 100),
      organization: text(b.organization, 200),
      category: text(b.category, 100),
      state: text(b.state, 60),
      city: text(b.city, 80),
      value_inr: value,
      summary: text(b.summary, 20000),
      closing_date: day(b.closing_date),
      published_at: instant(b.published_at),
      amended_at: instant(b.amended_at),
      amendment_count: Math.min(1000, Math.max(0, Math.trunc(Number(b.amendment_count) || 0))),
      closed: b.status === "closed",
      submission_mode: mode,
      notice_type: text(b.notice_type, 30) ?? "tender",
      detail,
    },
  };
}

/** One company account + one computer + the program's own tender number: nothing a caller sends can name a row of another account. */
export const sourceKeyOf = (accountId: string, computer: string, localId: string) => `app:${accountId}:${computer}:${localId}`;
export const keyPrefixOf = (accountId: string) => `app:${accountId}:`;

/** The same address every time the same tender is sent again (it does not follow later title edits, so a shared link keeps working). */
export const slugOf = (title: string, key: string) => `${slugify(title).slice(0, 80) || "tender"}-${createHash("sha1").update(key).digest("hex").slice(0, 8)}`;
