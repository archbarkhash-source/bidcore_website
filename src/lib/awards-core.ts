// Tender award results: a published record of who won a public or private tender and for how much, with the bids received, as the award notice or result says. The rules that need no database
// (what a record may contain, its address, how amounts and dates read) so they can be unit-tested and used by the admin screen in the browser.
import { rupeeText } from "@/lib/company-profile-core";

export const AWARD_STATUSES = ["draft", "published"] as const;
export type AwardStatus = (typeof AWARD_STATUSES)[number];

export const TENDER_TYPES = ["government", "private"] as const;
export type TenderType = (typeof TENDER_TYPES)[number];
export const TENDER_TYPE_LABEL: Record<TenderType, string> = { government: "Government / public tender", private: "Private tender" };

export const OUTCOMES = ["awarded", "l1", "cancelled"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const OUTCOME_LABEL: Record<Outcome, string> = { awarded: "Awarded", l1: "Lowest bidder (L1) declared", cancelled: "Cancelled or re-tendered" };

/** One bid on the result. Rank 1 is the lowest bid (L1), as works tenders are decided. */
export interface Bid {
  company: string;
  amount: number | null; // rupees
}
export const MAX_BIDS = 25;

export interface AwardInput {
  tender_type: TenderType;
  outcome: Outcome;
  bids: Bid[]; // the bids received, lowest first
  title: string; // the work, as the tender names it
  reference_no: string | null; // the department's tender / NIT number
  authority: string; // the department or body that awarded it
  state: string | null;
  city: string | null;
  category: string | null; // Civil, Roads, Electrical ...
  awarded_to: string | null; // the winning company, as the notice names it (none when the tender was cancelled)
  company_slug: string | null; // that company's Bidcore profile, when it has one
  estimated_value: number | null; // rupees
  award_value: number | null; // rupees
  bidders: number | null; // how many bids were received
  award_date: string | null; // YYYY-MM-DD
  completion_period: string | null; // "18 months"
  source_url: string | null; // where the award notice is published
  summary: string | null; // plain words about the work or the award
}

export interface PublicAward extends AwardInput {
  id: number;
  slug: string;
  status: AwardStatus;
  updated_at: string;
}

export type Checked<T> = { ok: true; value: T } | { ok: false; field: string; message: string };

const text = (v: unknown, max: number): string | null => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) || null : null);

/** "₹ 12,34,567" or "1234567" -> 1234567; empty -> null; anything else -> "bad". */
export function rupees(v: unknown): number | null | "bad" {
  const raw = typeof v === "string" ? v.replace(/[₹,\s]|rs\.?/gi, "") : v;
  if (raw === undefined || raw === null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && n <= 1e13 ? Math.round(n) : "bad";
}

/** "ABC Infra, 23850000" per line (or a list of {company, amount}) -> bids, the lowest amount first (L1). A line with no amount comes after those with one. "bad" when a line has no company or an amount that is not a number. */
export function parseBids(raw: unknown): Bid[] | "bad" {
  const lines: { company: string; amount: unknown }[] = [];
  if (typeof raw === "string") {
    for (const line of raw.split(/\r?\n/)) {
      const t = line.trim();
      if (!t) continue;
      // the company, then a comma, then an amount that may carry commas ("24,510,000" or "2,45,10,000"): the shortest company name that leaves such an amount at the end
      const m = /^(.*?\S)\s*,\s*((?:₹|rs\.?)?\s*\d[\d,.]*)$/i.exec(t);
      lines.push(m ? { company: m[1], amount: m[2] } : { company: t, amount: "" });
    }
  } else if (Array.isArray(raw)) {
    for (const x of raw) if (x && typeof x === "object") lines.push({ company: String((x as Record<string, unknown>).company ?? ""), amount: (x as Record<string, unknown>).amount });
  }
  const bids: Bid[] = [];
  for (const l of lines) {
    const company = text(l.company, 200);
    const amount = rupees(l.amount);
    if (!company || amount === "bad") return "bad";
    bids.push({ company, amount });
  }
  return bids.map((b, i) => ({ b, i })).sort((x, y) => (x.b.amount ?? Infinity) - (y.b.amount ?? Infinity) || x.i - y.i).map((x) => x.b);
}

export function parseAward(b: Record<string, unknown>, today = new Date()): Checked<AwardInput> {
  const title = text(b.title, 300);
  if (!title) return { ok: false, field: "title", message: "Enter the name of the work." };
  const authority = text(b.authority, 200);
  if (!authority) return { ok: false, field: "authority", message: "Enter the department or body that awarded it." };
  const tender_type = (TENDER_TYPES as readonly string[]).includes(String(b.tender_type)) ? (b.tender_type as TenderType) : "government";
  const outcome = (OUTCOMES as readonly string[]).includes(String(b.outcome)) ? (b.outcome as Outcome) : "awarded";
  const bids = parseBids(b.bids);
  if (bids === "bad") return { ok: false, field: "bids", message: "Each bidder needs a company name, and the amount in rupees as a number, for example 23850000." };
  if (bids.length > MAX_BIDS) return { ok: false, field: "bids", message: `List up to ${MAX_BIDS} bids.` };
  // the winner: chosen, else the lowest bid of the list (L1)
  const awarded_to = text(b.awarded_to, 200) ?? (outcome === "cancelled" ? null : bids[0]?.company ?? null);
  if (!awarded_to && outcome !== "cancelled") return { ok: false, field: "awarded_to", message: "Enter the company that won it, or list the bids." };
  const est = rupees(b.estimated_value);
  const val = rupees(b.award_value);
  if (est === "bad") return { ok: false, field: "estimated_value", message: "Enter the estimated value in rupees, for example 25000000." };
  if (val === "bad") return { ok: false, field: "award_value", message: "Enter the award value in rupees, for example 23850000." };
  let bidders: number | null = null;
  if (String(b.bidders ?? "").trim() !== "") {
    bidders = Number(b.bidders);
    if (!Number.isInteger(bidders) || bidders < 1 || bidders > 500) return { ok: false, field: "bidders", message: "Enter how many bids were received, from 1 to 500." };
  }
  let award_date: string | null = null;
  const d = text(b.award_date, 10);
  if (d) {
    const t = Date.parse(`${d}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== d) return { ok: false, field: "award_date", message: "Enter the award date as YYYY-MM-DD." };
    if (t > today.getTime() + 86_400_000) return { ok: false, field: "award_date", message: "The award date cannot be in the future." };
    if (d < "2000-01-01") return { ok: false, field: "award_date", message: "Enter a date from the year 2000." };
    award_date = d;
  }
  let source_url: string | null = null;
  const u = text(b.source_url, 500);
  if (u) {
    try {
      const parsed = new URL(u);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("scheme");
      source_url = parsed.toString();
    } catch {
      return { ok: false, field: "source_url", message: "Enter the link to the award notice, starting with https://." };
    }
  }
  const slug = text(b.company_slug, 200)?.toLowerCase() ?? null;
  if (slug && !/^[a-z0-9][a-z0-9-]*$/.test(slug)) return { ok: false, field: "company_slug", message: "That is not a company page address." };
  return {
    ok: true,
    value: {
      tender_type,
      outcome,
      bids,
      title,
      reference_no: text(b.reference_no, 120),
      authority,
      state: text(b.state, 80),
      city: text(b.city, 100),
      category: text(b.category, 80),
      awarded_to,
      company_slug: slug,
      estimated_value: est,
      award_value: val ?? (outcome === "cancelled" ? null : (bids.find((x) => x.company === awarded_to)?.amount ?? bids[0]?.amount ?? null)), // the awardee's own bid, else the lowest
      bidders,
      award_date,
      completion_period: text(b.completion_period, 100),
      source_url,
      summary: text(b.summary, 1500),
    },
  };
}

const slugBase = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** The address of an award: the work and the place, kept to a readable length. `suffix` makes it unique when two records would read the same. */
export function awardSlug(a: Pick<AwardInput, "title" | "city" | "state">, suffix = ""): string {
  const base = slugBase([a.title, a.city ?? a.state ?? ""].filter(Boolean).join(" ")).slice(0, 90).replace(/-+$/g, "");
  return `${base || "award"}${suffix ? `-${suffix}` : ""}`;
}

/** How a bid compares with the lowest one: "Lowest", then "+4.2% over lowest". */
export function overLowest(amount: number | null, lowest: number | null): string {
  if (amount === null || lowest === null || lowest <= 0) return "";
  if (amount === lowest) return "Lowest";
  return `+${(((amount - lowest) / lowest) * 100).toFixed(1)}% over lowest`;
}

export const awardValueText = (n: number | null): string => (n === null ? "Not stated" : rupeeText(n));

/** How far below (or above) the estimate the award is: "7.2% below the estimate"; null when either figure is missing or the estimate is zero. */
export function againstEstimate(estimated: number | null, award: number | null): string | null {
  if (estimated === null || award === null || estimated <= 0) return null;
  const pct = ((award - estimated) / estimated) * 100;
  if (Math.abs(pct) < 0.05) return "At the estimate";
  return `${Math.abs(pct).toFixed(1)}% ${pct < 0 ? "below" : "above"} the estimate`;
}
