// The database side of the directory's search-engine pages (seo-directory-core.ts): two grouped queries over the LISTED companies for the counts (kept in memory for ten minutes), and one
// query for the companies of a page. No contact field is read here.
import "server-only";
import { db } from "@/lib/db";
import { ensureTables, listByClause, type DirectoryPage } from "@/lib/directory";
import { FACETS, facetOfType, facetSql, facetsOfTerms, normSql, normTerm } from "@/lib/seo-facets";
import { geoOf } from "@/lib/seo-geo";
import { PAGE_SIZE, allPages, buildIndex, facetPath, pathOf, type FacetRow, type PageInfo, type SeoIndex, type Spec, type TypeRow } from "@/lib/seo-directory-core";

const EMPTY: SeoIndex = { national: { total: 0, verified: 0, byFacet: new Map() }, states: new Map() };
const TTL_MS = 10 * 60 * 1000;

/** The words that decide which trade facet a company belongs to, as parallel arrays for the query (`whole` = the whole word must equal it; else it only has to appear as whole words). */
function mapping(): { terms: string[]; facets: string[]; whole: boolean[] } {
  const terms: string[] = [];
  const facets: string[] = [];
  const whole: boolean[] = [];
  for (const f of FACETS) {
    if (f.kind !== "trade") continue;
    for (const t of f.exact) { terms.push(t); facets.push(f.slug); whole.push(true); }
    for (const t of f.phrases) { terms.push(t); facets.push(f.slug); whole.push(false); }
  }
  return { terms, facets, whole };
}

/** Each company's trades and keywords, normalised, one row each (companies listed in the directory only). */
const COMPANY_TERMS = `ct AS (
  SELECT DISTINCT d.key AS ckey, ${normSql("k")} AS t
    FROM directory_companies d
    LEFT JOIN company_extras e ON e.company_key = d.key
    CROSS JOIN LATERAL unnest(COALESCE(d.trades, '{}') || COALESCE(e.keywords, '{}')) AS k
   WHERE d.listed = TRUE AND btrim(k) <> ''
)`;
const MAPPED = `m(term, facet, whole) AS (SELECT * FROM unnest($1::text[], $2::text[], $3::boolean[])),
tm AS (SELECT DISTINCT t FROM ct WHERE t <> ''),
mp AS (SELECT DISTINCT tm.t, m.facet FROM tm JOIN m ON (m.whole AND tm.t = m.term) OR (NOT m.whole AND (' ' || tm.t || ' ') LIKE ('% ' || m.term || ' %')))`;

let memo: { at: number; value: Promise<Loaded> } | null = null;
interface Loaded { index: SeoIndex; pages: PageInfo[] }

async function load(): Promise<Loaded> {
  try {
    await ensureTables();
    const map = mapping();
    const [types, facets] = await Promise.all([
      db.$queryRawUnsafe<{ st: string; cy: string; type: string; n: bigint; v: bigint }[]>(
        `SELECT LOWER(TRIM(COALESCE(state, ''))) AS st, LOWER(TRIM(COALESCE(city, ''))) AS cy, type, COUNT(*) AS n, COUNT(*) FILTER (WHERE admin_verified_at IS NOT NULL) AS v
           FROM directory_companies WHERE listed = TRUE GROUP BY 1, 2, 3`,
      ),
      db.$queryRawUnsafe<{ st: string; cy: string; facet: string; n: bigint; v: bigint }[]>(
        `WITH ${COMPANY_TERMS}, ${MAPPED}
         SELECT LOWER(TRIM(COALESCE(d.state, ''))) AS st, LOWER(TRIM(COALESCE(d.city, ''))) AS cy, mp.facet, COUNT(DISTINCT ct.ckey) AS n, COUNT(DISTINCT ct.ckey) FILTER (WHERE d.admin_verified_at IS NOT NULL) AS v
           FROM ct JOIN mp ON mp.t = ct.t JOIN directory_companies d ON d.key = ct.ckey GROUP BY 1, 2, 3`,
        map.terms, map.facets, map.whole,
      ),
    ]);
    const typeRows: TypeRow[] = types.map((r) => ({ state: r.st, city: r.cy, type: r.type, n: Number(r.n), v: Number(r.v) }));
    const facetRows: FacetRow[] = facets.map((r) => ({ state: r.st, city: r.cy, facet: r.facet, n: Number(r.n), v: Number(r.v) }));
    const index = buildIndex(typeRows, facetRows, (t) => facetOfType(t)?.slug ?? null);
    return { index, pages: allPages(index) };
  } catch {
    return { index: EMPTY, pages: [] };
  }
}

/** The counts of every place and trade, shared for ten minutes. Empty when the directory cannot be read (every such page then answers 404). */
export function loadSeo(): Promise<Loaded> {
  if (!memo || Date.now() - memo.at > TTL_MS) {
    const value = load();
    memo = { at: Date.now(), value };
    value.then((v) => { if (v.index === EMPTY && memo?.value === value) memo = null; }).catch(() => { memo = null; });
  }
  return memo.value;
}
export const loadIndex = async (): Promise<SeoIndex> => (await loadSeo()).index;
export const forgetSeo = () => { memo = null; };

/** The companies of one page of one result list: the same people the counts were made from, verified first, then by name. */
export async function companiesOf(spec: Spec, page: number): Promise<DirectoryPage | null> {
  const params: unknown[] = [];
  const where: string[] = ["listed = TRUE"];
  if (spec.kind !== "facet") {
    const pairs = [...(spec.kind === "city" || spec.kind === "city-facet" ? spec.city.pairs : spec.state.pairs).values()];
    params.push(pairs.map((p) => p[0]), pairs.map((p) => p[1]));
    where.push(`EXISTS (SELECT 1 FROM unnest($1::text[], $2::text[]) AS p(s, c) WHERE p.s = LOWER(TRIM(COALESCE(state, ''))) AND p.c = LOWER(TRIM(COALESCE(city, ''))))`);
  }
  if (spec.kind === "facet" || spec.kind === "state-facet" || spec.kind === "city-facet") where.push(facetSql(spec.facet, params));
  const res = await listByClause(where.join(" AND "), params, "(admin_verified_at IS NOT NULL) DESC, name ASC", page, PAGE_SIZE);
  return res.ok ? res.data : null;
}

/** For a company's own page: the place and trade pages it belongs on (only those that exist). */
export async function pagesOfCompany(c: { city: string | null; state: string | null; trades: string[]; keywords: string[]; type: string | null }): Promise<{ href: string; label: string }[]> {
  const { index } = await loadSeo();
  const g = geoOf(c.city, c.state);
  const out: { href: string; label: string }[] = [];
  const have = (href: string) => out.some((x) => x.href === href);
  const st = g.stateSlug ? index.states.get(g.stateSlug) : undefined;
  const city = st && g.citySlug ? st.cities.get(g.citySlug) : undefined;
  const facets = [...facetsOfTerms([...c.trades, ...c.keywords])];
  const typeF = facetOfType(c.type);
  if (typeF) facets.push(typeF);
  const take = (spec: Spec, label: string) => {
    const info = pathOf(spec);
    if (!have(info)) out.push({ href: info, label });
  };
  if (st && city) take({ kind: "city", state: st, city }, `Contractors in ${city.name}`);
  if (st) take({ kind: "state", state: st }, `Contractors in ${st.name}`);
  for (const f of facets.slice(0, 6)) {
    if (st && city && city.counts.byFacet.get(f.slug)) take({ kind: "city-facet", state: st, city, facet: f }, `${f.title} in ${city.name}`);
    else if (st && st.counts.byFacet.get(f.slug)) take({ kind: "state-facet", state: st, facet: f }, `${f.title} in ${st.name}`);
    if (f.kind === "trade" && (index.national.byFacet.get(f.slug) ?? 0) > 0) out.push({ href: facetPath(f), label: `${f.title} in India` });
  }
  return out;
}

/** Words companies wrote that belong to no trade page yet (most used first), so the admin can add them to a trade. */
export async function unmappedTerms(limit = 40): Promise<{ term: string; n: number }[]> {
  try {
    await ensureTables();
    const map = mapping();
    const rows = await db.$queryRawUnsafe<{ t: string; n: bigint }[]>(
      `WITH ${COMPANY_TERMS}, ${MAPPED}
       SELECT ct.t, COUNT(*) AS n FROM ct WHERE ct.t <> '' AND NOT EXISTS (SELECT 1 FROM mp WHERE mp.t = ct.t) GROUP BY ct.t ORDER BY n DESC, ct.t LIMIT ${Math.max(1, Math.min(200, limit))}`,
      map.terms, map.facets, map.whole,
    );
    return rows.map((r) => ({ term: r.t, n: Number(r.n) }));
  } catch {
    return [];
  }
}
export { normTerm };
