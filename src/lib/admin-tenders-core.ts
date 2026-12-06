// The website's tender admin: the pure rules (no database, no network), so they can be unit-tested. See admin-tenders.ts for the storage and the routes.
//
// Who is the admin: see admin-password-core.ts (User ID + password, no member account). The rules below need no database.

/** A change request from another website must not be accepted just because the browser attached the cookie: the Origin must be this site (or absent for a same-site tool). */
export function sameOrigin(origin: string | null, host: string | null): boolean {
  if (!origin) return false; // a browser always sends Origin on a POST; refuse when it is missing
  try {
    return !!host && new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export interface TenderInput {
  title: string;
  reference_no: string | null;
  organization: string | null;
  category: string | null;
  state: string | null;
  city: string | null;
  value_inr: number | null;
  summary: string | null;
  closing_date: string | null; // YYYY-MM-DD
  published_date: string | null; // the date the issuer published the notice / proposal (YYYY-MM-DD); empty = the day it is added here
  official_url: string | null; // https only
  eligibility: string | null;
  clarification_deadline: string | null; // the RFI / queries due date
  site_visit_date: string | null;
  online_bid_date: string | null; // last day to submit the bid online
  offline_bid_date: string | null; // last day to deliver the physical (offline) documents
  bid_security: string | null; // as the notice states it (an amount, a percentage or the instrument); never worked out
  required_documents: string[];
}

export type Parsed = { ok: true; value: TenderInput } | { ok: false; field: string; message: string };

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim().slice(0, max);
  return t || null;
};

function isoDate(v: unknown): string | null | "bad" {
  const t = text(v, 20);
  if (!t) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return "bad";
  const d = new Date(`${t}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t ? "bad" : t;
}

/** Validates what the admin typed. Nothing is invented: an empty optional field stays empty; a value in the wrong shape is refused with the field's name. */
export function parseTenderInput(b: Record<string, unknown>): Parsed {
  const title = text(b.title, 300);
  if (!title || title.length < 5) return { ok: false, field: "title", message: "Enter the tender's title (at least 5 characters)." };
  const closing = isoDate(b.closing_date);
  if (closing === "bad") return { ok: false, field: "closing_date", message: "Enter the closing date as year-month-day, for example 2026-12-31." };
  const published = isoDate(b.published_date);
  if (published === "bad") return { ok: false, field: "published_date", message: "Enter the published date as year-month-day, for example 2026-10-30." };
  const clar = isoDate(b.clarification_deadline);
  if (clar === "bad") return { ok: false, field: "clarification_deadline", message: "Enter the clarification deadline as year-month-day." };
  const visit = isoDate(b.site_visit_date);
  if (visit === "bad") return { ok: false, field: "site_visit_date", message: "Enter the site visit date as year-month-day." };
  const online = isoDate(b.online_bid_date);
  if (online === "bad") return { ok: false, field: "online_bid_date", message: "Enter the online bid submission date as year-month-day." };
  const offline = isoDate(b.offline_bid_date);
  if (offline === "bad") return { ok: false, field: "offline_bid_date", message: "Enter the offline bid submission date as year-month-day." };
  let value: number | null = null;
  const rawValue = typeof b.value_inr === "string" ? b.value_inr.replace(/[,\s]/g, "") : b.value_inr;
  if (rawValue !== undefined && rawValue !== null && rawValue !== "") {
    value = Number(rawValue);
    if (!Number.isFinite(value) || value < 0 || value > 1e13) return { ok: false, field: "value_inr", message: "Enter the estimated value in rupees as a number." };
  }
  let officialUrl = text(b.official_url, 500);
  if (officialUrl) {
    if (!/^https:\/\//i.test(officialUrl)) officialUrl = `https://${officialUrl.replace(/^http:\/\//i, "")}`;
    try {
      new URL(officialUrl);
    } catch {
      return { ok: false, field: "official_url", message: "Enter a valid web address for the official notice." };
    }
  }
  const docsRaw = Array.isArray(b.required_documents) ? b.required_documents : typeof b.required_documents === "string" ? b.required_documents.split(/\r?\n/) : [];
  const docs = docsRaw.map((d) => text(d, 200)).filter((d): d is string => !!d).slice(0, 40);
  return {
    ok: true,
    value: {
      title,
      reference_no: text(b.reference_no, 120),
      organization: text(b.organization, 200),
      category: text(b.category, 100),
      state: text(b.state, 100),
      city: text(b.city, 120),
      value_inr: value,
      summary: text(b.summary, 8000),
      closing_date: closing,
      published_date: published,
      official_url: officialUrl,
      eligibility: text(b.eligibility, 4000),
      clarification_deadline: clar,
      site_visit_date: visit,
      online_bid_date: online,
      offline_bid_date: offline,
      bid_security: text(b.bid_security, 300),
      required_documents: docs,
    },
  };
}

/** A published date is a calendar day: stored at noon UTC so it reads as the same day in every time zone. */
export const publishedAtOf = (day: string | null): string | null => (day ? `${day}T12:00:00Z` : null);

/** Where a tender row came from decides what the admin may do with it. */
export type Origin = "admin" | "software";
export const originOf = (sourceKey: string): Origin => (sourceKey.startsWith("admin:") ? "admin" : "software");

/**
 * Every tender can be edited, withdrawn and restored. Only a tender the admin typed on the site can be deleted: a tender published from the BidcoreAI software is that
 * software's record, so a delete would come back with its next `push-all`, and so would an edit - the software re-sends every field each time it publishes the tender
 * (the form warns about that). The software's own tender fields the form does not show (`detail` keys such as documents) are kept when it is edited here.
 */
export function allowedActions(origin: Origin): ("update" | "withdraw" | "restore" | "delete")[] {
  return origin === "admin" ? ["update", "withdraw", "restore", "delete"] : ["update", "withdraw", "restore"];
}

/** The form's fields written over a tender's stored `detail`: a field left empty is removed, every other key of the stored detail is kept as it is. */
export function mergeDetail(existing: Record<string, unknown> | null | undefined, t: Pick<TenderInput, "official_url" | "eligibility" | "clarification_deadline" | "site_visit_date" | "online_bid_date" | "offline_bid_date" | "bid_security" | "required_documents">): Record<string, unknown> {
  const d: Record<string, unknown> = { ...(existing ?? {}) };
  const put = (k: string, v: unknown, has: boolean) => {
    if (has) d[k] = v;
    else delete d[k];
  };
  put("official_url", t.official_url, !!t.official_url);
  put("eligibility", t.eligibility, !!t.eligibility);
  put("clarification_deadline", t.clarification_deadline, !!t.clarification_deadline);
  put("site_visit_date", t.site_visit_date, !!t.site_visit_date);
  put("online_bid_date", t.online_bid_date, !!t.online_bid_date);
  put("offline_bid_date", t.offline_bid_date, !!t.offline_bid_date);
  put("bid_security", t.bid_security, !!t.bid_security);
  put("required_documents", t.required_documents, t.required_documents.length > 0);
  return d;
}
