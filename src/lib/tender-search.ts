// The pure rules behind search, filters and sorting on /tenders (no database, no React), so they can be tested and used on both sides.
export type SearchParams = Record<string, string | undefined>;

export const SORTS = ["relevance", "newest", "closing_soon", "value_high", "value_low"] as const;
export type Sort = (typeof SORTS)[number];

export const isSearching = (p: SearchParams): boolean => Boolean(p.q?.trim() || p.keywords?.trim());

/** The order actually used: the one asked for, else best match while searching and newest otherwise. */
export function effectiveSort(p: SearchParams): Sort {
  const asked = SORTS.find((s) => s === p.sort);
  if (asked && !(asked === "relevance" && !isSearching(p))) return asked;
  return isSearching(p) ? "relevance" : "newest";
}

/** A rupee amount typed by a person ("10,00,000", "₹ 500000") as a number; undefined when it is not one. */
export function rupees(raw: string | undefined): number | undefined {
  const text = (raw ?? "").replace(/[₹,\s]/g, "");
  if (!text) return undefined;
  const n = Number(text);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export const TENDER_TYPES: [string, string][] = [
  ["government", "Government"],
  ["psu", "Government/PSUs"],
  ["private", "Private"],
];

const LAKH = 100_000;
const CRORE = 10_000_000;

export const VALUE_BANDS: { label: string; min: string; max: string }[] = [
  { label: "Under ₹10 lakh", min: "", max: String(10 * LAKH) },
  { label: "₹10 lakh to ₹1 crore", min: String(10 * LAKH), max: String(CRORE) },
  { label: "₹1 crore to ₹10 crore", min: String(CRORE), max: String(10 * CRORE) },
  { label: "₹10 crore to ₹100 crore", min: String(10 * CRORE), max: String(100 * CRORE) },
  { label: "Over ₹100 crore", min: String(100 * CRORE), max: "" },
];

function money(n: number): string {
  if (n >= CRORE) return `₹${+(n / CRORE).toFixed(2)} crore`;
  if (n >= LAKH) return `₹${+(n / LAKH).toFixed(2)} lakh`;
  return `₹${n.toLocaleString("en-IN")}`;
}

/** The /tenders address with these changes; an empty value removes the filter. Changing anything goes back to page 1. */
export function tendersHref(current: SearchParams, changes: SearchParams = {}): string {
  const next: SearchParams = { ...current, page: undefined, ...changes };
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(next)) {
    if (!v) continue;
    if ((k === "status" && v === "open") || (k === "role" && v !== "sub") || (k === "page" && v === "1")) continue; // the defaults stay out of the address
    qs.set(k, v);
  }
  const s = qs.toString();
  return s ? `/tenders?${s}` : "/tenders";
}

/** One removable tag per filter in use. Status and sort have their own always-visible controls, so they are not tags. */
export function activeFilters(p: SearchParams): { key: string; label: string; href: string }[] {
  const out: { key: string; label: string; href: string }[] = [];
  const add = (key: string, label: string, changes: SearchParams) => out.push({ key, label, href: tendersHref(p, changes) });
  if (p.q?.trim()) add("q", `Search: ${p.q.trim()}`, { q: undefined });
  const keywords = (p.keywords ?? "").split(",").map((k) => k.trim()).filter(Boolean);
  for (const k of keywords) add(`kw:${k}`, `Keyword: ${k}`, { keywords: keywords.filter((x) => x !== k).join(",") });
  const type = TENDER_TYPES.find(([v]) => v === p.type);
  if (type) add("type", `${type[1]} tenders`, { type: undefined });
  if (p.category) add("category", p.category, { category: undefined });
  if (p.state) add("state", p.state, { state: undefined });
  if (p.city) add("city", `City: ${p.city}`, { city: undefined });
  if (p.organization) add("organization", p.organization, { organization: undefined });
  const min = rupees(p.value_min);
  const max = rupees(p.value_max);
  if (min !== undefined || max !== undefined) {
    const label = min !== undefined && max !== undefined ? `${money(min)} to ${money(max)}` : min !== undefined ? `Over ${money(min)}` : `Under ${money(max as number)}`;
    add("value", label, { value_min: undefined, value_max: undefined });
  }
  if (p.closing_within_days) add("closing", `Closing within ${p.closing_within_days} days`, { closing_within_days: undefined });
  return out;
}

export interface PathStep {
  label: string;
  href?: string; // the last step is where the person is, so it has no address
}

/** The path above the tender search: Tenders > Government > Roads > Maharashtra > Pune, each step a search that stops there. Keywords and other filters are not part of the path. */
export function searchPath(p: SearchParams): PathStep[] {
  const steps: PathStep[] = [];
  const so_far: SearchParams = {};
  const add = (label: string, changes: SearchParams) => {
    Object.assign(so_far, changes);
    steps.push({ label, href: tendersHref({}, so_far) });
  };
  add("Tenders", {});
  const type = TENDER_TYPES.find(([v]) => v === p.type);
  if (type) add(type[1], { type: type[0] });
  if (p.category) add(p.category, { category: p.category });
  if (p.state) add(p.state, { state: p.state });
  if (p.city) add(p.city, { city: p.city });
  const words = [p.q, p.keywords].map((x) => x?.trim()).filter(Boolean).join(", ");
  if (words) steps.push({ label: `“${words.length > 40 ? `${words.slice(0, 40)}…` : words}”` });
  steps[steps.length - 1] = { label: steps[steps.length - 1].label }; // the current step is not a link
  return steps;
}

/** The path above one tender: its category, then its city (or state), then its reference number. Each is a search for that. */
export function tenderPath(t: { category: string | null; state: string | null; city: string | null; reference_no: string | null; title: string }): PathStep[] {
  const steps: PathStep[] = [];
  if (t.category) steps.push({ label: t.category, href: tendersHref({}, { category: t.category }) });
  else steps.push({ label: "Tenders", href: "/tenders" });
  const where = t.city ?? t.state;
  if (where) steps.push({ label: where, href: tendersHref({}, { category: t.category ?? undefined, ...(t.city ? { city: t.city } : { state: t.state ?? undefined }) }) });
  steps.push({ label: t.reference_no ?? t.title });
  return steps;
}
