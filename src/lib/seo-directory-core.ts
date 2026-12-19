// The directory's search-engine pages, from the directory itself:
//   /contractors/<state>                              contractors in a state
//   /contractors/<state>/<city>                       contractors in a city
//   /contractors/trade/<trade>                        a trade across India          (a company type is /contractors/<type>, the older category pages)
//   /contractors/<state>/<trade>                      a trade in a state
//   /contractors/<state>/<city>/<trade>               a trade in a city
// A page exists only when a listed company belongs on it (no company: 404). One or two companies: the page works for visitors but is kept out of search results (noindex, not in the sitemap).
// Three or more: offered to search engines. Every page is its own canonical address: a place, a trade and a place with a trade are different searches, even while they list the same companies.
// Pure: the counts come from seo-directory.ts.
import { FACETS, MAIN_CATEGORIES, facetOf, type Facet } from "@/lib/seo-facets";
import { citySegment, geoOf, stateBySlug, STATE_DEFS, slugify } from "@/lib/seo-geo";
import { citiesWithin } from "@/lib/pincode-core";

/** Proposed internal rule, not a search-engine requirement: a page is offered to search engines only with at least this many relevant companies. */
export const MIN_INDEXED = 3;
export const PAGE_SIZE = 24;
export type Treatment = "none" | "thin" | "index";
export const treatmentOf = (n: number): Treatment => (n <= 0 ? "none" : n < MIN_INDEXED ? "thin" : "index");

// ---- the numbers ---------------------------------------------------------------------------------------------------------------------------------------------------------------
export interface TypeRow { state: string; city: string; type: string; n: number; v: number }
export interface FacetRow { state: string; city: string; facet: string; n: number; v: number }

export interface Counts { total: number; verified: number; byFacet: Map<string, number> }
export interface PlaceNode { slug: string; name: string; counts: Counts; /** the stored (lower case) state and city of its companies, to find them again in the table */ pairs: Map<string, [string, string]> }
export interface CityNode extends PlaceNode { stateSlug: string }
export interface StateNode extends PlaceNode { ut: boolean; cities: Map<string, CityNode> }
export interface SeoIndex { national: Counts; states: Map<string, StateNode> }

const emptyCounts = (): Counts => ({ total: 0, verified: 0, byFacet: new Map() });
const bump = (m: Map<string, number>, k: string, n: number) => m.set(k, (m.get(k) ?? 0) + n);

/** From the two grouped queries: the companies by (state, city, type) and the companies by (state, city, trade facet). A company is in one row of the first; in the second it is in a row per facet it belongs to. */
export function buildIndex(typeRows: TypeRow[], facetRows: FacetRow[], typeFacetOf: (type: string) => string | null): SeoIndex {
  const idx: SeoIndex = { national: emptyCounts(), states: new Map() };
  const place = (rawState: string, rawCity: string) => {
    const g = geoOf(rawCity, rawState);
    if (!g.stateSlug) return { state: null as StateNode | null, city: null as CityNode | null };
    let st = idx.states.get(g.stateSlug);
    if (!st) idx.states.set(g.stateSlug, (st = { slug: g.stateSlug, name: g.state as string, ut: Boolean(stateBySlug(g.stateSlug)?.ut), counts: emptyCounts(), pairs: new Map(), cities: new Map() }));
    st.pairs.set(`${rawState}\u0000${rawCity}`, [rawState, rawCity]);
    let city: CityNode | null = null;
    if (g.citySlug) {
      city = st.cities.get(g.citySlug) ?? null;
      if (!city) st.cities.set(g.citySlug, (city = { slug: g.citySlug, name: g.city as string, stateSlug: g.stateSlug, counts: emptyCounts(), pairs: new Map() }));
      city.pairs.set(`${rawState}\u0000${rawCity}`, [rawState, rawCity]);
    }
    return { state: st, city };
  };
  for (const r of typeRows) {
    const { state, city } = place(r.state, r.city);
    const f = typeFacetOf(r.type);
    for (const c of [idx.national, state?.counts, city?.counts]) {
      if (!c) continue;
      c.total += r.n;
      c.verified += r.v;
      if (f) bump(c.byFacet, f, r.n);
    }
  }
  for (const r of facetRows) {
    const { state, city } = place(r.state, r.city);
    for (const c of [idx.national, state?.counts, city?.counts]) if (c) bump(c.byFacet, r.facet, r.n);
  }
  return idx;
}

// ---- pages -----------------------------------------------------------------------------------------------------------------------------------------------------------------------
export type Spec =
  | { kind: "state"; state: StateNode }
  | { kind: "city"; state: StateNode; city: CityNode }
  | { kind: "facet"; facet: Facet }
  | { kind: "state-facet"; state: StateNode; facet: Facet }
  | { kind: "city-facet"; state: StateNode; city: CityNode; facet: Facet };

export const facetPath = (f: Facet): string => (f.kind === "type" ? `/contractors/${f.slug}` : `/contractors/trade/${f.slug}`);
export function pathOf(s: Spec): string {
  switch (s.kind) {
    case "state": return `/contractors/${s.state.slug}`;
    case "city": return `/contractors/${s.state.slug}/${s.city.slug}`;
    case "facet": return facetPath(s.facet);
    case "state-facet": return `/contractors/${s.state.slug}/${s.facet.slug}`;
    case "city-facet": return `/contractors/${s.state.slug}/${s.city.slug}/${s.facet.slug}`;
  }
}
const countsOf = (idx: SeoIndex, s: Spec): Counts => {
  switch (s.kind) {
    case "state": return s.state.counts;
    case "city": return s.city.counts;
    case "facet": return { total: idx.national.byFacet.get(s.facet.slug) ?? 0, verified: 0, byFacet: new Map() };
    case "state-facet": return { total: s.state.counts.byFacet.get(s.facet.slug) ?? 0, verified: 0, byFacet: new Map() };
    case "city-facet": return { total: s.city.counts.byFacet.get(s.facet.slug) ?? 0, verified: 0, byFacet: new Map() };
  }
};
export const countOf = (idx: SeoIndex, s: Spec): number => countsOf(idx, s).total;

export interface Resolved { spec: Spec; page: number }
export type Resolution = { found: Resolved } | { redirect: string } | null;

const toPage = (rest: string[]): { rest: string[]; page: number } | null => {
  const i = rest.length - 2;
  if (i >= 0 && rest[i] === "page") {
    const n = Number(rest[i + 1]);
    return Number.isInteger(n) && n >= 2 && n < 10000 && String(n) === rest[i + 1] ? { rest: rest.slice(0, i), page: n } : null;
  }
  return { rest, page: 1 };
};

/** What /contractors/<segments> means. A segment after a state is a trade when it is one, otherwise a city of that state: the two can never be the same word (a city whose name is also a trade gets "-city"). */
export function resolve(idx: SeoIndex, segments: string[]): Resolution {
  const pg = toPage(segments);
  if (!pg || pg.rest.length === 0) return null;
  const [a, b, c, d] = pg.rest;
  const page = pg.page;
  if (a === "trade") {
    if (pg.rest.length !== 2) return null;
    const f = facetOf(b);
    if (!f) return null;
    if (f.kind === "type") return { redirect: `/contractors/${f.slug}` };
    return (idx.national.byFacet.get(f.slug) ?? 0) > 0 ? { found: { spec: { kind: "facet", facet: f }, page } } : null;
  }
  const state = idx.states.get(a);
  if (!state || state.counts.total === 0) return null;
  if (pg.rest.length === 1) return { found: { spec: { kind: "state", state }, page } };
  const f2 = facetOf(b);
  if (f2 && pg.rest.length === 2) return state.counts.byFacet.get(f2.slug) ? { found: { spec: { kind: "state-facet", state, facet: f2 }, page } } : null;
  if (f2) return null; // a trade is the last part
  // a city of that state; a city that is the same place as the state is the state's own page
  if (b === state.slug) return { redirect: `/contractors/${[state.slug, ...pg.rest.slice(2)].join("/")}${page > 1 ? `/page/${page}` : ""}` };
  const city = state.cities.get(b);
  if (!city) return null;
  if (pg.rest.length === 2) return { found: { spec: { kind: "city", state, city }, page } };
  if (pg.rest.length > 3) return null;
  const f3 = facetOf(c);
  if (!f3 || d !== undefined) return null;
  return city.counts.byFacet.get(f3.slug) ? { found: { spec: { kind: "city-facet", state, city, facet: f3 }, page } } : null;
}

// ---- text ------------------------------------------------------------------------------------------------------------------------------------------------------------------------
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (xs: string[]): string => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const lower = (s: string) => s.split(" ").map((w) => (/[A-Z]{2,}/.test(w) ? w : w.toLowerCase())).join(" ");

export interface PageText { title: string; heading: string; description: string; intro: string; faqs: { q: string; a: string }[] }

function placeOf(s: Spec): { short: string; full: string } {
  switch (s.kind) {
    case "state": case "state-facet": return { short: s.state.name, full: s.state.name };
    case "city": case "city-facet": return { short: s.city.name, full: `${s.city.name}, ${s.state.name}` };
    case "facet": return { short: "India", full: "India" };
  }
}
export const facetOfSpec = (s: Spec): Facet | null => (s.kind === "facet" || s.kind === "state-facet" || s.kind === "city-facet" ? s.facet : null);

const topFacets = (c: Counts, kind: "trade" | "type", k: number): { f: Facet; n: number }[] =>
  [...c.byFacet.entries()].flatMap(([slug, n]) => { const f = facetOf(slug); return f && f.kind === kind && n > 0 ? [{ f, n }] : []; }).sort((a, b) => b.n - a.n || a.f.title.localeCompare(b.f.title)).slice(0, k);

/** The text of a page from its real numbers. Titles stay near 60 characters and descriptions near 155; the numbers and the places make every page's text its own. */
export function textOf(idx: SeoIndex, s: Spec, page = 1): PageText {
  const where = placeOf(s);
  const f = facetOfSpec(s);
  const n = countOf(idx, s);
  const c = countsOf(idx, s);
  const verified = s.kind === "state" || s.kind === "city" ? c.verified : 0;
  const count = `${n} ${plural(n, "company", "companies")}`;
  const subject = f ? f.title : "Contractors";
  const noun = f ? f.noun : "contractors and construction companies";
  let title = `${subject} in ${where.full} | Bidcore`;
  if (title.length > 66) title = `${subject} in ${where.short} | Bidcore`;
  const heading = `${subject} in ${where.short}`;
  const sub = s.kind === "city-facet" || s.kind === "state-facet" || s.kind === "facet" ? idxSub(idx, s) : null;
  const trades = (s.kind === "state" || s.kind === "city" ? topFacets(c, "trade", 5) : []).map((x) => lower(x.f.title.replace(/ Contractors$/, "")));
  const types = (s.kind === "state" || s.kind === "city" ? topFacets(c, "type", 3) : []).map((x) => `${x.n} ${lower(x.f.title)}`);
  const ver = verified ? `${verified} ${plural(verified, "has", "have")} the Verified badge` : "";

  let description: string;
  if (f && f.kind === "trade") {
    const base = `Find ${noun} in ${where.short} specializing in ${f.specializing}. Explore company profiles and contact relevant contractors on Bidcore.`;
    const withCount = `${base} ${n} listed.`;
    description = withCount.length <= 165 ? withCount : base;
  } else if (f) {
    description = `Find ${noun} in ${where.short}. Explore ${count} listed on Bidcore, open their company profiles and contact the ones that fit your project.`;
  } else {
    description = `Find ${n === 1 ? "1 contractor or construction company" : `${n} contractors and construction companies`} in ${where.short}${trades.length ? `, including ${list(trades.slice(0, 3))} specialists` : ""}. Explore company profiles on Bidcore.`;
    if (description.length > 165) description = `Find ${n === 1 ? "1 contractor or construction company" : `${n} contractors and construction companies`} in ${where.short}. Explore company profiles and contact relevant contractors on Bidcore.`;
  }
  if (page > 1) {
    title = `${title.replace(/ \| Bidcore$/, "")} - Page ${page} | Bidcore`;
    description = `${description} Page ${page}.`;
  }

  const intro =
    (f
      ? `${n === 1 ? `Bidcore lists 1 company in the ${noun} category in ${where.full}.` : `Bidcore lists ${n} ${noun} in ${where.full}.`} ${f.title.replace(/ Contractors$/, "").replace(/^./, (m) => m.toUpperCase())} ${f.kind === "trade" ? `work is ${f.about}.` : `are ${f.about}.`} `
      : `Bidcore lists ${n} ${plural(n, "contractor or construction company", "contractors and construction companies")} in ${where.full}${ver ? `, and ${ver}` : ""}. `) +
    (types.length ? `By type: ${list(types)}. ` : "") +
    (trades.length ? `The work they list most: ${list(trades)}. ` : "") +
    (sub && sub.length ? `${sub.join(" ")} ` : "") +
    `Open a company to see its work, location and credentials, then enquire or invite it to quote on your tender.`;

  const faqs: { q: string; a: string }[] = [
    { q: `How many ${noun} are listed in ${where.short}?`, a: `${count} ${plural(n, "is", "are")} listed on Bidcore in ${where.full} today${ver ? `, and ${ver}` : ""}. The list grows as companies add themselves, which is free.` },
  ];
  if (!f && types.length) faqs.push({ q: `What kinds of companies are listed in ${where.short}?`, a: `${list(types)}. Choose the type that matches how you buy: a general or EPC contractor for a whole job, a specialty contractor for one trade.` });
  if (!f && trades.length) faqs.push({ q: `Which trades do companies in ${where.short} list most often?`, a: `${list(topFacets(c, "trade", 6).map((x) => `${lower(x.f.title.replace(/ Contractors$/, ""))} (${x.n})`))}. A company is counted once for each trade it lists.` });
  faqs.push(
    { q: `How do I choose between ${noun} in ${where.short}?`, a: `Ask more than one company for a quotation on the same drawings and quantities and compare them side by side. Look at the projects each company lists, the places it works in, and whether it carries the Bidcore Verified badge. Price is only one part of the choice.` },
    { q: `What does the Verified badge mean?`, a: `The Bidcore team checked the company's details before giving the badge. A company without it is not necessarily a poor choice; it has simply not been checked yet.` },
    { q: `Can I list my company here for free?`, a: `Yes. Adding a company to the Bidcore directory is free. A company with its place and trades filled in appears on the pages for its city, its state and its trades.` },
  );
  return { title, heading, description, intro, faqs };
}
/** One sentence about where the trade is found, from the index: "Chennai has 4 of them, Madurai 2." */
function idxSub(idx: SeoIndex, s: Spec): string[] {
  const f = facetOfSpec(s) as Facet;
  if (s.kind === "facet") {
    const rows = [...idx.states.values()].map((st) => ({ name: st.name, n: st.counts.byFacet.get(f.slug) ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 4);
    return rows.length > 1 ? [`By state: ${list(rows.map((r) => `${r.name} ${r.n}`))}.`] : [];
  }
  if (s.kind === "state-facet") {
    const rows = [...s.state.cities.values()].map((c) => ({ name: c.name, n: c.counts.byFacet.get(f.slug) ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 4);
    return rows.length > 1 ? [`By city: ${list(rows.map((r) => `${r.name} ${r.n}`))}.`] : [];
  }
  return [];
}

// ---- links -----------------------------------------------------------------------------------------------------------------------------------------------------------------------
export interface Link { href: string; label: string; n?: number }
export interface LinkGroup { title: string; links: Link[] }

const cityList = (st: StateNode): CityNode[] => [...st.cities.values()].sort((a, b) => b.counts.total - a.counts.total || a.name.localeCompare(b.name));
const stateList = (idx: SeoIndex): StateNode[] => [...idx.states.values()].filter((s) => s.counts.total > 0).sort((a, b) => b.counts.total - a.counts.total || a.name.localeCompare(b.name));

/** Cities of the state near this one (by distance when both are known to the directory's place list), else the busiest others. */
function nearby(st: StateNode, city: CityNode, limit: number): CityNode[] {
  const near = new Set(citiesWithin(city.name, 160).map((x) => slugify(x)));
  const others = cityList(st).filter((c) => c.slug !== city.slug);
  const close = others.filter((c) => near.has(slugify(c.name)));
  return (close.length ? close : others).slice(0, limit);
}

/** The links that tie the pages together: parent places, the cities and trades beneath, related trades and nearby cities. Only to pages that have companies. */
export function linksOf(idx: SeoIndex, s: Spec): LinkGroup[] {
  const groups: LinkGroup[] = [];
  const f = facetOfSpec(s);
  const related = (c: Counts, exceptSlug: string | null, mk: (x: Facet) => string, k: number): Link[] => {
    const here = f && f.kind === "trade" ? f.category : null;
    return topFacets(c, "trade", 40)
      .filter((x) => x.f.slug !== exceptSlug)
      .sort((a, b) => Number(b.f.category === here) - Number(a.f.category === here) || b.n - a.n)
      .slice(0, k)
      .map((x) => ({ href: mk(x.f), label: x.f.title, n: x.n }));
  };
  switch (s.kind) {
    case "state": {
      groups.push({ title: `Cities in ${s.state.name}`, links: cityList(s.state).map((c) => ({ href: `/contractors/${s.state.slug}/${c.slug}`, label: `Contractors in ${c.name}`, n: c.counts.total })) });
      groups.push({ title: `Trades in ${s.state.name}`, links: related(s.state.counts, null, (x) => `/contractors/${s.state.slug}/${x.slug}`, 24) });
      groups.push({ title: "Company types", links: topFacets(s.state.counts, "type", 9).map((x) => ({ href: `/contractors/${s.state.slug}/${x.f.slug}`, label: x.f.title, n: x.n })) });
      groups.push({ title: "Other states", links: stateList(idx).filter((x) => x.slug !== s.state.slug).slice(0, 12).map((x) => ({ href: `/contractors/${x.slug}`, label: `Contractors in ${x.name}`, n: x.counts.total })) });
      break;
    }
    case "city": {
      groups.push({ title: `Trades in ${s.city.name}`, links: related(s.city.counts, null, (x) => `/contractors/${s.state.slug}/${s.city.slug}/${x.slug}`, 24) });
      groups.push({ title: "Company types", links: topFacets(s.city.counts, "type", 9).map((x) => ({ href: `/contractors/${s.state.slug}/${s.city.slug}/${x.f.slug}`, label: x.f.title, n: x.n })) });
      groups.push({ title: `Other cities in ${s.state.name}`, links: nearby(s.state, s.city, 10).map((c) => ({ href: `/contractors/${s.state.slug}/${c.slug}`, label: `Contractors in ${c.name}`, n: c.counts.total })) });
      groups.push({ title: "Explore", links: [{ href: `/contractors/${s.state.slug}`, label: `All contractors in ${s.state.name}` }, { href: "/contractors", label: "All contractors in India" }] });
      break;
    }
    case "facet": {
      const fc = s.facet;
      groups.push({ title: `${fc.title} by state`, links: stateList(idx).flatMap((st) => { const n = st.counts.byFacet.get(fc.slug) ?? 0; return n ? [{ href: `/contractors/${st.slug}/${fc.slug}`, label: `${fc.title} in ${st.name}`, n }] : []; }) });
      groups.push({ title: "Related contractor categories", links: related(idx.national, fc.slug, (x) => facetPath(x), 12) });
      groups.push({ title: "Explore", links: [{ href: "/contractors", label: "All contractors in India" }, { href: "/contractors/trade", label: "All trades" }] });
      break;
    }
    case "state-facet": {
      const fc = s.facet;
      groups.push({ title: `${fc.title} by city in ${s.state.name}`, links: cityList(s.state).flatMap((c) => { const n = c.counts.byFacet.get(fc.slug) ?? 0; return n ? [{ href: `/contractors/${s.state.slug}/${c.slug}/${fc.slug}`, label: `${fc.title} in ${c.name}`, n }] : []; }) });
      groups.push({ title: "Related contractor categories", links: related(s.state.counts, fc.slug, (x) => `/contractors/${s.state.slug}/${x.slug}`, 12) });
      groups.push({ title: `${fc.title} in other states`, links: stateList(idx).filter((st) => st.slug !== s.state.slug).flatMap((st) => { const n = st.counts.byFacet.get(fc.slug) ?? 0; return n ? [{ href: `/contractors/${st.slug}/${fc.slug}`, label: `${fc.title} in ${st.name}`, n }] : []; }).slice(0, 12) });
      groups.push({ title: "Explore", links: [{ href: `/contractors/${s.state.slug}`, label: `All contractors in ${s.state.name}` }, { href: facetPath(fc), label: `${fc.title} across India` }] });
      break;
    }
    case "city-facet": {
      const fc = s.facet;
      groups.push({ title: "Related contractor categories", links: related(s.city.counts, fc.slug, (x) => `/contractors/${s.state.slug}/${s.city.slug}/${x.slug}`, 12) });
      groups.push({ title: "Nearby cities", links: nearby(s.state, s.city, 10).flatMap((c) => { const n = c.counts.byFacet.get(fc.slug) ?? 0; return n ? [{ href: `/contractors/${s.state.slug}/${c.slug}/${fc.slug}`, label: `${fc.title} in ${c.name}`, n }] : []; }) });
      groups.push({ title: "Explore", links: [{ href: `/contractors/${s.state.slug}/${s.city.slug}`, label: `All contractors in ${s.city.name}` }, { href: `/contractors/${s.state.slug}/${fc.slug}`, label: `${fc.title} in ${s.state.name}` }, { href: facetPath(fc), label: `${fc.title} across India` }] });
      break;
    }
  }
  return groups.filter((g) => g.links.length > 0);
}

export function crumbsOf(s: Spec): { name: string; path: string }[] {
  const base = [{ name: "Home", path: "/" }, { name: "Contractors", path: "/contractors" }];
  switch (s.kind) {
    case "state": return [...base, { name: s.state.name, path: pathOf(s) }];
    case "city": return [...base, { name: s.state.name, path: `/contractors/${s.state.slug}` }, { name: s.city.name, path: pathOf(s) }];
    case "facet": return [...base, { name: "Trades", path: "/contractors/trade" }, { name: s.facet.title, path: pathOf(s) }];
    case "state-facet": return [...base, { name: s.state.name, path: `/contractors/${s.state.slug}` }, { name: s.facet.title, path: pathOf(s) }];
    case "city-facet": return [...base, { name: s.state.name, path: `/contractors/${s.state.slug}` }, { name: s.city.name, path: `/contractors/${s.state.slug}/${s.city.slug}` }, { name: s.facet.title, path: pathOf(s) }];
  }
}

/** "Location" and "Specialization" lines shown under the heading. */
export function factsOf(s: Spec): { label: string; value: string }[] {
  const f = facetOfSpec(s);
  const where = placeOf(s);
  const out: { label: string; value: string }[] = [{ label: "Location", value: where.full }];
  if (f) out.push({ label: f.kind === "trade" ? "Specialization" : "Business type", value: f.kind === "trade" ? f.category : f.title });
  return out;
}

// ---- every page, for the sitemap and the admin view ---------------------------------------------------------------------------------------------------------------
export interface PageInfo { path: string; kind: Spec["kind"]; n: number; treatment: Treatment; canonical: string; title: string; description: string; place: string; facet: string | null; stateSlug: string | null }

export function allPages(idx: SeoIndex): PageInfo[] {
  const out: PageInfo[] = [];
  const add = (spec: Spec) => {
    const n = countOf(idx, spec);
    if (n <= 0) return;
    const t = textOf(idx, spec);
    out.push({
      path: pathOf(spec),
      kind: spec.kind,
      n,
      treatment: treatmentOf(n),
      canonical: pathOf(spec),
      title: t.title,
      description: t.description,
      place: placeOf(spec).full,
      facet: facetOfSpec(spec)?.slug ?? null,
      stateSlug: spec.kind === "facet" ? null : spec.state.slug,
    });
  };
  for (const f of FACETS) if (f.kind === "trade") add({ kind: "facet", facet: f });
  for (const st of idx.states.values()) {
    add({ kind: "state", state: st });
    for (const f of FACETS) add({ kind: "state-facet", state: st, facet: f });
    for (const c of st.cities.values()) {
      add({ kind: "city", state: st, city: c });
      for (const f of FACETS) add({ kind: "city-facet", state: st, city: c, facet: f });
    }
  }
  return out;
}

/** What goes in the sitemap: the pages with enough companies. */
export const sitemapPaths = (pages: PageInfo[]): string[] => pages.filter((p) => p.treatment === "index" && p.canonical === p.path).map((p) => p.path);

/** Pages whose title or description is the same as another page's. */
export function duplicateMeta(pages: PageInfo[]): { field: "title" | "description"; text: string; paths: string[] }[] {
  const out: { field: "title" | "description"; text: string; paths: string[] }[] = [];
  for (const field of ["title", "description"] as const) {
    const by = new Map<string, string[]>();
    for (const p of pages.filter((x) => x.canonical === x.path)) by.set(p[field], [...(by.get(p[field]) ?? []), p.path]);
    for (const [text, paths] of by) if (paths.length > 1) out.push({ field, text, paths });
  }
  return out;
}

export { MAIN_CATEGORIES, STATE_DEFS, citySegment };
