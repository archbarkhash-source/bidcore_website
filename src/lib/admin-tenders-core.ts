// The website's tender admin: the pure rules (no database, no network), so they can be unit-tested. See admin-tenders.ts for the storage and the routes.
//
// Who is an admin: a signed-in member whose e-mail is in the host setting ADMIN_EMAILS (comma separated). There is no admin password and no admin account to create:
// the member signs in with the usual e-mail code. With ADMIN_EMAILS unset nobody is an admin and every admin address answers "not found".

/** The members who may administer tenders. `env` is process.env.ADMIN_EMAILS. */
export function adminEmails(env: string | undefined): string[] {
  return (env ?? "")
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
}

export function isAdminEmail(email: string | null | undefined, env: string | undefined): boolean {
  const e = (email ?? "").trim().toLowerCase();
  return !!e && adminEmails(env).includes(e);
}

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
  official_url: string | null; // https only
  eligibility: string | null;
  clarification_deadline: string | null;
  site_visit_date: string | null;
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
  const clar = isoDate(b.clarification_deadline);
  if (clar === "bad") return { ok: false, field: "clarification_deadline", message: "Enter the clarification deadline as year-month-day." };
  const visit = isoDate(b.site_visit_date);
  if (visit === "bad") return { ok: false, field: "site_visit_date", message: "Enter the site visit date as year-month-day." };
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
      official_url: officialUrl,
      eligibility: text(b.eligibility, 4000),
      clarification_deadline: clar,
      site_visit_date: visit,
      required_documents: docs,
    },
  };
}

/** Where a tender row came from decides what the admin may do with it. */
export type Origin = "admin" | "software";
export const originOf = (sourceKey: string): Origin => (sourceKey.startsWith("admin:") ? "admin" : "software");

/**
 * A tender published from the BidcoreAI software is that software's record: the next `push-all` rewrites it, so the admin can only hide / show it (an edit or a delete would
 * silently come back). A tender the admin typed on the site is the site's own: it can be edited, withdrawn and deleted.
 */
export function allowedActions(origin: Origin): ("update" | "withdraw" | "restore" | "delete")[] {
  return origin === "admin" ? ["update", "withdraw", "restore", "delete"] : ["withdraw", "restore"];
}
