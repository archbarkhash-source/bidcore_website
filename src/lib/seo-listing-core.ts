// The search-result pages made for search engines: every city that has listed companies (/contractors/in/<city>), a company type or a trade inside a city
// (/contractors/in/<city>/<type or trade>), a state (/contractors/state/<state>) and a trade over the whole country (/contractors/trade/<trade>).
// They are made from the directory itself: the text states real counts (how many companies, how many verified, which types and trades), so no two pages read alike
// and none is written for a place or trade that has no company. Pure: no database (the numbers are read in seo-listing.ts).
import { CONTRACTOR_CATEGORIES } from "@/lib/contractor-categories";
import { SPECIALTY_PAGES, citySlugOf } from "@/lib/specialty-trades";

/** A page is offered to search engines (listed in the sitemap, no noindex) only with at least this many companies on it: a page with one company is thin. */
export const MIN_INDEXED = 3;

export interface TypeRow { city: string; state: string | null; type: string; n: number; verified: number }
export interface TermRow { city: string; term: string; label: string; n: number }

export interface Counted { key: string; slug: string; label: string; n: number }
export interface Place {
  city: string;
  state: string | null;
  slug: string;
  total: number;
  verified: number;
  types: Counted[]; // company types in the city, most first
  terms: Counted[]; // trades and keywords in the city, most first (a specialty trade that has its own page is not here)
}
export interface Region { state: string; slug: string; total: number; verified: number; cities: Place[]; types: Counted[]; terms: Counted[] }

const slugOf = citySlugOf;

/** Every word a specialty page (flooring, waterproofing ...) already answers: those searches have their own pages, so a city page for them is not made here. */
export const SPECIALTY_TERMS: Set<string> = new Set(SPECIALTY_PAGES.flatMap((p) => p.terms.map((t) => t.toLowerCase())));

/** The page a company type has in the category list ("EPC Contractor" -> epc-contractors); a type without one gets a slug of its own name. */
export function typeSlugOf(type: string): string {
  const c = CONTRACTOR_CATEGORIES.find((x) => x.filter.type?.toLowerCase() === type.toLowerCase());
  return c ? c.slug : slugOf(type);
}
/** The type as a plural heading ("EPC Contractor" -> "EPC Contractors"). */
export function typeTitleOf(type: string): string {
  const c = CONTRACTOR_CATEGORIES.find((x) => x.filter.type?.toLowerCase() === type.toLowerCase());
  if (c) return c.title;
  return /s$/i.test(type) ? type : `${type}s`;
}

const top = (m: Map<string, Counted>): Counted[] => [...m.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
const add = (m: Map<string, Counted>, key: string, slug: string, label: string, n: number) => {
  const have = m.get(key);
  if (have) have.n += n;
  else m.set(key, { key, slug, label, n });
};

/** The places, states and trades with their counts, from the two grouped queries. Rows with no city are skipped (a page needs a place). */
export function buildListing(typeRows: TypeRow[], termRows: TermRow[]): { places: Place[]; regions: Region[]; terms: Counted[] } {
  const byCity = new Map<string, Place>();
  for (const r of typeRows) {
    const city = r.city.trim();
    const slug = slugOf(city);
    if (!slug) continue;
    let p = byCity.get(slug);
    if (!p) byCity.set(slug, (p = { city, state: r.state?.trim() || null, slug, total: 0, verified: 0, types: [], terms: [] }));
    p.total += r.n;
    p.verified += r.verified;
    const have = p.types.find((t) => t.key === r.type.toLowerCase());
    if (have) have.n += r.n;
    else p.types.push({ key: r.type.toLowerCase(), slug: typeSlugOf(r.type), label: r.type, n: r.n });
  }
  const national = new Map<string, Counted>();
  const termsOf = new Map<string, Map<string, Counted>>();
  for (const r of termRows) {
    const slug = slugOf(r.city);
    const p = byCity.get(slug);
    const word = r.term.trim().toLowerCase();
    if (!p || !word || SPECIALTY_TERMS.has(word) || word.length > 40) continue;
    const tslug = slugOf(r.label);
    if (!tslug) continue;
    const m = termsOf.get(slug) ?? new Map<string, Counted>();
    termsOf.set(slug, m);
    add(m, tslug, tslug, r.label.trim(), r.n);
    add(national, tslug, tslug, r.label.trim(), r.n);
  }
  const places = [...byCity.values()];
  for (const p of places) {
    p.types.sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
    p.terms = top(termsOf.get(p.slug) ?? new Map());
  }
  places.sort((a, b) => b.total - a.total || a.city.localeCompare(b.city));
  const regions = new Map<string, Region>();
  const regionTypes = new Map<string, Map<string, Counted>>();
  const regionTerms = new Map<string, Map<string, Counted>>();
  for (const p of places) {
    if (!p.state) continue;
    const slug = slugOf(p.state);
    if (!slug) continue;
    let g = regions.get(slug);
    if (!g) regions.set(slug, (g = { state: p.state, slug, total: 0, verified: 0, cities: [], types: [], terms: [] }));
    g.total += p.total;
    g.verified += p.verified;
    g.cities.push(p);
    const ty = regionTypes.get(slug) ?? new Map<string, Counted>();
    regionTypes.set(slug, ty);
    for (const t of p.types) add(ty, t.key, t.slug, t.label, t.n);
    const te = regionTerms.get(slug) ?? new Map<string, Counted>();
    regionTerms.set(slug, te);
    for (const t of p.terms) add(te, t.key, t.slug, t.label, t.n);
  }
  for (const [slug, g] of regions) {
    g.types = top(regionTypes.get(slug) ?? new Map());
    g.terms = top(regionTerms.get(slug) ?? new Map());
  }
  return { places, regions: [...regions.values()].sort((a, b) => b.total - a.total || a.state.localeCompare(b.state)), terms: top(national) };
}

/** What a /contractors/in/<city>/<what> address means: a company type, or a trade of that city; nothing when the city has no such company. */
export function resolveWhat(place: Place, what: string): { kind: "type"; type: string; title: string; n: number } | { kind: "term"; term: string; title: string; n: number } | null {
  const t = place.types.find((x) => x.slug === what);
  if (t) return { kind: "type", type: t.label, title: typeTitleOf(t.label), n: t.n };
  const k = place.terms.find((x) => x.slug === what);
  if (k) return { kind: "term", term: k.label, title: `${headline(k.label)} Companies`, n: k.n };
  return null;
}

/** Each word starts with a capital; "&" and small words and acronyms stay as they are. */
export function headline(s: string): string {
  return s.replace(/\S+/g, (w) => (w === "&" || w === "and" || w === "of" || w === "in" ? w : /^[A-Z]{2,}/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)));
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (xs: string[]): string => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const lower = (s: string) => (/[A-Z]{2,}/.test(s) ? s : s.toLowerCase());
/** "General Contractors" for one company reads "general contractor". */
const counted = (n: number, noun: string) => `${n} ${n === 1 ? lower(noun).replace(/s$/, "").replace(/ies$/, "y") : lower(noun)}`;

export interface PageText { title: string; heading: string; description: string; intro: string; faqs: { q: string; a: string }[] }

interface Scope {
  /** "Mumbai" / "Maharashtra" / "India" */
  where: string;
  /** the group the page is about: "contractors and construction companies", "EPC Contractors", "Infrastructure companies" */
  noun: string;
  total: number;
  verified: number | null;
  types: Counted[];
  terms: Counted[];
  /** the place's own state, for a city */
  state?: string | null;
  cities?: Counted[];
}

const share = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "0%");

/** The text of a place page from its real numbers. Titles stay near 60 characters, descriptions near 155. */
export function pageText(s: Scope, kind: "city" | "city-what" | "state" | "trade"): PageText {
  const { where, total, verified } = s;
  const noun = s.noun;
  const whole = kind === "city" || kind === "state";
  const count = `${total} ${plural(total, "company", "companies")}`;
  const wholeCount = `${total} ${plural(total, "contractor and construction company", "contractors and construction companies")}`;
  const typeBits = s.types.slice(0, 3).map((t) => counted(t.n, typeTitleOf(t.label)));
  const termBits = s.terms.slice(0, 5).map((t) => lower(t.label));
  const ver = !verified ? "" : verified > 0 ? `${verified} ${plural(verified, "has", "have")} the Verified badge` : "none has the Verified badge yet";
  const title = kind === "state" || kind === "city" ? `Contractors in ${where}: ${total} Listed ${plural(total, "Company", "Companies")} | Bidcore` : `${noun} in ${where}: ${total} Listed | Bidcore`;
  const heading = kind === "trade" ? `${noun} in India` : `${noun} in ${where}`;
  const head = whole ? `${wholeCount} in ${where}` : `${count} listed in ${where}`;
  const tail = `${verified ? `, ${verified} verified` : ""}. Compare profiles and invite companies to quote. Free on Bidcore.`;
  const withTypes = `${head}${typeBits.length ? ` (${list(typeBits)})` : ""}${tail}`;
  const description = withTypes.length <= 160 ? withTypes : `${head}${tail}`; // search results cut a description near 160 characters
  const intro =
    `Bidcore lists ${whole ? `${wholeCount} in ${where}` : `${counted(total, noun)} in ${where}`}${ver ? `, and ${ver}` : ""}. ` +
    (typeBits.length ? `By type: ${list(typeBits)}. ` : "") +
    (termBits.length ? `The work they list most: ${list(termBits)}. ` : "") +
    `Open a company to see its work, location and credentials, then enquire or invite it to quote on your tender.`;

  const faqs: { q: string; a: string }[] = [
    {
      q: `How many ${lower(noun)} are listed in ${where}?`,
      a: `${count} ${plural(total, "is", "are")} listed on Bidcore in ${where} today${ver ? `, and ${ver}` : ""}. The list grows as companies add themselves, which is free.`,
    },
  ];
  if (s.types.length > 1 || s.types.length === 1) {
    faqs.push({
      q: `What kinds of companies are listed in ${where}?`,
      a: `${list(s.types.slice(0, 6).map((t) => `${t.n} ${lower(typeTitleOf(t.label))} (${share(t.n, total)})`))}. Choose the type that matches how you buy: a general or EPC contractor for a whole job, a subcontractor or specialty contractor for one trade.`,
    });
  }
  if (termBits.length) {
    faqs.push({
      q: `Which trades do companies in ${where} list most often?`,
      a: `${list(s.terms.slice(0, 6).map((t) => `${lower(t.label)} (${t.n})`))}. A company is counted once for each word it lists on its profile.`,
    });
  }
  faqs.push(
    {
      q: `How do I choose between ${lower(noun)} in ${where}?`,
      a: `Ask more than one company for a quotation on the same drawings and quantities and compare them side by side. Look at the projects each company lists, the places it works in, and whether it carries the Bidcore Verified badge. Price is only one part of the choice.`,
    },
    {
      q: `What does the Verified badge mean?`,
      a: `The Bidcore team checked the company's details before giving the badge. A company without it is not necessarily a poor choice; it has simply not been checked yet.`,
    },
    {
      q: `Can I list my company here for free?`,
      a: `Yes. Adding a company to the Bidcore directory is free. A company with its place and trades filled in appears on the page for its city and its trades.`,
    },
  );
  return { title, heading, description, intro, faqs };
}

/** A page is shown to search engines only when it holds enough companies. */
export const isIndexable = (n: number): boolean => n >= MIN_INDEXED;

export const cityPath = (citySlug: string, what?: string): string => `/contractors/in/${citySlug}${what ? `/${what}` : ""}`;
export const statePath = (stateSlug: string): string => `/contractors/state/${stateSlug}`;
export const tradePath = (termSlug: string): string => `/contractors/trade/${termSlug}`;
