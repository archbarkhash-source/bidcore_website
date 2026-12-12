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

/**
 * The fields beyond the original form, named as NHAI, the central portal (CPPP) and the state e-procurement notices name them. They are stored in the tender's `detail`
 * under these keys and travel in `TenderInput.extra`: only the ones filled in are present. Rupee amounts are numbers; the rest are text (dates as YYYY-MM-DD, times as HH:MM).
 */
export const EXTRA_TEXT = {
  tender_id: 120, // the portal's own tender ID (the reference number is the department's file number)
  opportunity_type: 60, // Direct Bid, Pre-qualification, ...
  procurement_type: 60, // Tender type: Open Tender, Limited Tender, Single Tender, EOI, RFP, ...
  tender_category: 60, // Works, Goods, Services, Consultancy
  contract_type: 80, // Type / form of contract: Item rate, Lump sum, EPC, HAM, ...
  organisation_chain: 300, // Ministry > Department > Division, as the portal prints it
  department: 200,
  inviting_authority_name: 200,
  inviting_authority_address: 400,
  country: 60,
  district: 100,
  work_location: 300, // where the work is done (site / village / stretch)
  pincode: 10,
  cover_type: 100, // what the covers hold: Technical / Financial, Fee / PQQ / Technical / Financial, ...
  completion_period: 100, // period of work, as printed ("18 months")
  payment_mode: 40, // Online / Offline / Both
  emd_exemption: 10, // "yes" / "no": is exemption from EMD allowed
  bid_security_form: 200, // the instrument for the bid security / EMD (Bank Guarantee, DD, ...)
  pre_bid_venue: 300,
} as const;
export const EXTRA_DATES = ["doc_download_start", "doc_download_end", "clarification_start", "bid_submission_start"] as const;
export const EXTRA_TIMES = ["doc_download_start_time", "doc_download_end_time", "clarification_start_time", "bid_submission_start_time", "site_visit_time"] as const;
export const EXTRA_MONEY = ["tender_fee", "emd_amount", "bid_security_amount", "performance_security"] as const;
export const EXTRA_COUNTS = { bid_validity_days: 3650, number_of_covers: 9 } as const;
export const EXTRA_KEYS: readonly string[] = [...Object.keys(EXTRA_TEXT), ...EXTRA_DATES, ...EXTRA_TIMES, ...EXTRA_MONEY, ...Object.keys(EXTRA_COUNTS)];
export type ExtraKey = keyof typeof EXTRA_TEXT | (typeof EXTRA_DATES)[number] | (typeof EXTRA_TIMES)[number] | (typeof EXTRA_MONEY)[number] | keyof typeof EXTRA_COUNTS;
export type Extra = Partial<Record<ExtraKey, string | number>>;

export interface TenderInput {
  title: string;
  reference_no: string | null;
  organization: string | null;
  category: string | null;
  tender_type?: "government" | "psu" | "private" | null; // chosen by the admin; empty = worked out from the issuer and links (opportunity-kind.ts)
  state: string | null;
  city: string | null;
  value_inr: number | null;
  summary: string | null;
  closing_date: string | null; // YYYY-MM-DD
  published_date: string | null; // the day it is published on bidcore.in (YYYY-MM-DD); empty = the day it is added here
  issuer_published_date: string | null; // the date the government / issuer published the notice or proposal (YYYY-MM-DD), as printed on it
  official_url: string | null; // https only
  eligibility: string | null;
  clarification_deadline: string | null; // the RFI / queries due date
  site_visit_date: string | null;
  online_bid_date: string | null; // the bid opening date (the stored key kept its first name, "online bid date", so tenders saved earlier still read it)
  offline_bid_date: string | null; // last day to deliver the physical (offline) documents
  opening_time: string | null; // the time of day the bids are opened on the bid opening date, HH:MM 24-hour, India time
  closing_time: string | null; // the time of day the bid submission closes on the closing date, HH:MM 24-hour, India time
  etender_url: string | null; // the e-tender portal where the bid must be submitted online (https only)
  bid_security: string | null; // as the notice states it (an amount, a percentage or the instrument); never worked out
  required_documents: string[];
  contact_name: string | null; // whom to contact about the tender (shown to every viewer)
  contact_designation: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  extra?: Extra; // the fields above (EXTRA_*), only those filled in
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

/** A rupee amount as typed: "₹ 2,88,119.50", "Rs. 12,50,000" or a plain number. null = empty; "bad" = not an amount. */
function rupeeAmount(v: unknown): number | null | "bad" {
  const raw = typeof v === "string" ? v.replace(/[,\s₹]|rs\.?/gi, "") : v;
  if (raw === undefined || raw === null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && n <= 1e13 ? n : "bad";
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const FIELD_NAME = (k: string) => k.replace(/_/g, " ");

/** The fields in EXTRA_*: each checked by its kind; an empty one is left out, a wrong one is refused with its name. */
function parseExtra(b: Record<string, unknown>): { ok: true; extra: Extra } | { ok: false; field: string; message: string } {
  const extra: Record<string, string | number> = {};
  for (const [k, max] of Object.entries(EXTRA_TEXT)) {
    const v = text(b[k], max);
    if (v) extra[k] = v;
  }
  if (extra.emd_exemption && extra.emd_exemption !== "yes" && extra.emd_exemption !== "no") return { ok: false, field: "emd_exemption", message: "Choose Yes or No for EMD exemption, or leave it empty." };
  if (extra.pincode && !/^\d{6}$/.test(String(extra.pincode))) return { ok: false, field: "pincode", message: "Enter the PIN code as 6 digits." };
  for (const k of EXTRA_DATES) {
    const v = isoDate(b[k]);
    if (v === "bad") return { ok: false, field: k, message: `Enter the ${FIELD_NAME(k)} as year-month-day, for example 2026-12-31.` };
    if (v) extra[k] = v;
  }
  for (const k of EXTRA_TIMES) {
    const v = text(b[k], 10);
    if (v && !HHMM.test(v)) return { ok: false, field: k, message: `Enter the ${FIELD_NAME(k)} as hours:minutes in 24-hour format, for example 15:00.` };
    if (v) extra[k] = v;
  }
  for (const k of EXTRA_MONEY) {
    const v = rupeeAmount(b[k]);
    if (v === "bad") return { ok: false, field: k, message: `Enter the ${FIELD_NAME(k)} in rupees as a number.` };
    if (v !== null) extra[k] = v;
  }
  for (const [k, max] of Object.entries(EXTRA_COUNTS)) {
    const raw = typeof b[k] === "string" ? (b[k] as string).trim() : b[k];
    if (raw === undefined || raw === null || raw === "") continue;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > max) return { ok: false, field: k, message: `Enter the ${FIELD_NAME(k)} as a whole number from 1 to ${max}.` };
    extra[k] = n;
  }
  return { ok: true, extra };
}

/** Validates what the admin typed. Nothing is invented: an empty optional field stays empty; a value in the wrong shape is refused with the field's name. */
export function parseTenderInput(b: Record<string, unknown>): Parsed {
  const title = text(b.title, 600); // a government notice can name several projects in its title
  if (!title || title.length < 5) return { ok: false, field: "title", message: "Enter the tender's title (at least 5 characters)." };
  const type = text(b.tender_type, 20);
  if (type && type !== "government" && type !== "psu" && type !== "private") return { ok: false, field: "tender_type", message: "Choose Government, Government/PSUs or Private as the tender type, or leave it empty." };
  const closing = isoDate(b.closing_date);
  if (closing === "bad") return { ok: false, field: "closing_date", message: "Enter the closing date as year-month-day, for example 2026-12-31." };
  const published = isoDate(b.published_date);
  if (published === "bad") return { ok: false, field: "published_date", message: "Enter the bidcore.in published date as year-month-day, for example 2026-12-06." };
  const issuerPublished = isoDate(b.issuer_published_date);
  if (issuerPublished === "bad") return { ok: false, field: "issuer_published_date", message: "Enter the date the government published the notice as year-month-day, for example 2026-10-30." };
  const clar = isoDate(b.clarification_deadline);
  if (clar === "bad") return { ok: false, field: "clarification_deadline", message: "Enter the clarification deadline as year-month-day." };
  const visit = isoDate(b.site_visit_date);
  if (visit === "bad") return { ok: false, field: "site_visit_date", message: "Enter the site visit date as year-month-day." };
  const online = isoDate(b.online_bid_date);
  if (online === "bad") return { ok: false, field: "online_bid_date", message: "Enter the bid opening date as year-month-day." };
  const closingTime = text(b.closing_time, 10);
  if (closingTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(closingTime)) return { ok: false, field: "closing_time", message: "Enter the bid submission time as hours:minutes in 24-hour format, for example 15:00." };
  const openingTime = text(b.opening_time, 10);
  if (openingTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(openingTime)) return { ok: false, field: "opening_time", message: "Enter the bid opening time as hours:minutes in 24-hour format, for example 15:30." };
  let etenderUrl = text(b.etender_url, 500);
  if (etenderUrl) {
    if (!/^https:\/\//i.test(etenderUrl)) etenderUrl = `https://${etenderUrl.replace(/^http:\/\//i, "")}`;
    try {
      new URL(etenderUrl);
    } catch {
      return { ok: false, field: "etender_url", message: "Enter a valid web address for the e-tender submission portal." };
    }
  }
  const offline = isoDate(b.offline_bid_date);
  if (offline === "bad") return { ok: false, field: "offline_bid_date", message: "Enter the offline bid submission date as year-month-day." };
  const value = rupeeAmount(b.value_inr);
  if (value === "bad") return { ok: false, field: "value_inr", message: "Enter the estimated value in rupees as a number." };
  const more = parseExtra(b);
  if (!more.ok) return more;
  let officialUrl = text(b.official_url, 500);
  if (officialUrl) {
    if (!/^https:\/\//i.test(officialUrl)) officialUrl = `https://${officialUrl.replace(/^http:\/\//i, "")}`;
    try {
      new URL(officialUrl);
    } catch {
      return { ok: false, field: "official_url", message: "Enter a valid web address for the official notice." };
    }
  }
  const contactEmail = text(b.contact_email, 200)?.toLowerCase() ?? null;
  if (contactEmail && !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(contactEmail)) return { ok: false, field: "contact_email", message: "Enter a valid contact email address." };
  const contactPhone = text(b.contact_phone, 40);
  if (contactPhone && !/^\+?[\d\s()-]{8,}$/.test(contactPhone)) return { ok: false, field: "contact_phone", message: "Enter a valid contact phone number." };
  const docsRaw = Array.isArray(b.required_documents) ? b.required_documents : typeof b.required_documents === "string" ? b.required_documents.split(/\r?\n/) : [];
  const docs = docsRaw.map((d) => text(d, 200)).filter((d): d is string => !!d).slice(0, 40);
  return {
    ok: true,
    value: {
      title,
      reference_no: text(b.reference_no, 120),
      organization: text(b.organization, 200),
      category: text(b.category, 100),
      tender_type: type as TenderInput["tender_type"],
      state: text(b.state, 100),
      city: text(b.city, 120),
      value_inr: value,
      summary: text(b.summary, 8000),
      closing_date: closing,
      published_date: published,
      issuer_published_date: issuerPublished,
      official_url: officialUrl,
      eligibility: text(b.eligibility, 4000),
      clarification_deadline: clar,
      site_visit_date: visit,
      online_bid_date: online,
      offline_bid_date: offline,
      opening_time: openingTime,
      closing_time: closingTime,
      etender_url: etenderUrl,
      bid_security: text(b.bid_security, 300),
      required_documents: docs,
      contact_name: text(b.contact_name, 120),
      contact_designation: text(b.contact_designation, 100),
      contact_email: contactEmail,
      contact_phone: contactPhone,
      extra: more.extra,
    },
  };
}

/** A published date is a calendar day: stored at noon UTC so it reads as the same day in every time zone. */
export const publishedAtOf = (day: string | null): string | null => (day ? `${day}T12:00:00Z` : null);

/** Where a tender row came from decides what the admin may do with it. */
export type Origin = "admin" | "software";
export const originOf = (sourceKey: string): Origin => (sourceKey.startsWith("admin:") ? "admin" : "software");

/**
 * The admin can edit, withdraw, restore and completely delete every tender. A tender published from the BidcoreAI software is that software's record: it re-sends every
 * field each time it publishes the tender, so an edit is replaced by the next publish and a deleted one comes back if the software publishes it again (the form and the
 * delete confirmation say so). The software's own tender fields the form does not show (`detail` keys such as documents) are kept when it is edited here.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- kept so a rule per origin can come back without changing every caller
export function allowedActions(_origin: Origin): ("update" | "withdraw" | "restore" | "delete")[] {
  return ["update", "withdraw", "restore", "delete"];
}

/** The form's fields written over a tender's stored `detail`: a field left empty is removed, every other key of the stored detail is kept as it is. */
export function mergeDetail(existing: Record<string, unknown> | null | undefined, t: Pick<TenderInput, "official_url" | "eligibility" | "issuer_published_date" | "clarification_deadline" | "site_visit_date" | "online_bid_date" | "offline_bid_date" | "opening_time" | "closing_time" | "etender_url" | "bid_security" | "required_documents" | "tender_type" | "contact_name" | "contact_designation" | "contact_email" | "contact_phone"> & { extra?: Extra }): Record<string, unknown> {
  const d: Record<string, unknown> = { ...(existing ?? {}) };
  const put = (k: string, v: unknown, has: boolean) => {
    if (has) d[k] = v;
    else delete d[k];
  };
  put("official_url", t.official_url, !!t.official_url);
  put("eligibility", t.eligibility, !!t.eligibility);
  put("clarification_deadline", t.clarification_deadline, !!t.clarification_deadline);
  put("issuer_published_date", t.issuer_published_date, !!t.issuer_published_date);
  put("site_visit_date", t.site_visit_date, !!t.site_visit_date);
  put("online_bid_date", t.online_bid_date, !!t.online_bid_date);
  put("offline_bid_date", t.offline_bid_date, !!t.offline_bid_date);
  put("opening_time", t.opening_time, !!t.opening_time);
  put("closing_time", t.closing_time, !!t.closing_time);
  put("etender_url", t.etender_url, !!t.etender_url);
  put("bid_security", t.bid_security, !!t.bid_security);
  put("required_documents", t.required_documents, t.required_documents.length > 0);
  put("tender_type", t.tender_type, !!t.tender_type);
  put("contact_name", t.contact_name, !!t.contact_name);
  put("contact_designation", t.contact_designation, !!t.contact_designation);
  put("contact_email", t.contact_email, !!t.contact_email);
  put("contact_phone", t.contact_phone, !!t.contact_phone);
  if (t.extra) for (const k of EXTRA_KEYS) put(k, t.extra[k as ExtraKey], t.extra[k as ExtraKey] !== undefined);
  return d;
}
