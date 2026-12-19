import Link from "next/link";
import { FACETS, MAIN_CATEGORIES, facetForOldTerm, facetInQuery } from "@/lib/seo-facets";
import { geoOf } from "@/lib/seo-geo";
import { loadIndex } from "@/lib/seo-directory";
import { facetPath, pathOf } from "@/lib/seo-directory-core";

// "Browse by" on the contractor directory: every state, city, trade and kind of business that has a listed company, as plain links (no script, so search engines and visitors both follow them).
// The lists come from the directory itself, so a new place or trade appears here as soon as a company is listed there. When the search already names a place or a trade, its own page is offered first.
const chip = "inline-block rounded-full border border-slate-300 bg-white px-3.5 py-1 text-sm text-slate-700 hover:border-brand-navy hover:text-brand-navy";
const count = (n: number) => <span className="ml-1.5 text-slate-400">{n}</span>;

export default async function DirectoryBrowse({ state, city, q }: { state?: string; city?: string; q?: string }) {
  const idx = await loadIndex();
  const states = [...idx.states.values()].filter((s) => s.counts.total > 0).sort((a, b) => b.counts.total - a.counts.total || a.name.localeCompare(b.name));
  if (!states.length) return null;
  const cities = states
    .flatMap((s) => [...s.cities.values()].map((c) => ({ c, s })))
    .sort((a, b) => b.c.counts.total - a.c.counts.total || a.c.name.localeCompare(b.c.name))
    .slice(0, 60);
  const trades = FACETS.filter((f) => f.kind === "trade").map((f) => ({ f, n: idx.national.byFacet.get(f.slug) ?? 0 })).filter((x) => x.n > 0);
  const groups = MAIN_CATEGORIES.map((m) => ({ m, items: trades.filter((x) => x.f.category === m.name).sort((a, b) => b.n - a.n || a.f.title.localeCompare(b.f.title)) })).filter((g) => g.items.length > 0);
  const kinds = FACETS.filter((f) => f.kind === "type").map((f) => ({ f, n: idx.national.byFacet.get(f.slug) ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);

  // the pages for what was searched
  const near: { href: string; label: string }[] = [];
  const g = state || city ? geoOf(city, state) : null;
  const st = g?.stateSlug ? idx.states.get(g.stateSlug) : undefined;
  const ct = st && g?.citySlug ? st.cities.get(g.citySlug) : undefined;
  if (st && ct) near.push({ href: pathOf({ kind: "city", state: st, city: ct }), label: `All contractors in ${ct.name}` });
  if (st && !ct && state) near.push({ href: pathOf({ kind: "state", state: st }), label: `All contractors in ${st.name}` });
  const found = q ? (facetForOldTerm(q) ?? facetInQuery(q)?.facet ?? null) : null; // "civil", "fitout", "civil contractors in chennai"
  const named = found ? { facet: found } : null;
  if (named && (idx.national.byFacet.get(named.facet.slug) ?? 0) > 0) near.push({ href: facetPath(named.facet), label: `${named.facet.title} across India` });
  if (named && st && (st.counts.byFacet.get(named.facet.slug) ?? 0) > 0) near.push({ href: pathOf({ kind: "state-facet", state: st, facet: named.facet }), label: `${named.facet.title} in ${st.name}` });
  if (named && st && ct && (ct.counts.byFacet.get(named.facet.slug) ?? 0) > 0) near.push({ href: pathOf({ kind: "city-facet", state: st, city: ct, facet: named.facet }), label: `${named.facet.title} in ${ct.name}` });

  const summary = "cursor-pointer select-none rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:border-brand-navy [&::-webkit-details-marker]:hidden";
  const panel = "mt-3 w-full rounded-xl border border-slate-200 bg-white p-4 shadow-sm";
  return (
    <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6" aria-label="Browse the directory">
      <h2 className="text-sm font-semibold text-slate-900">Browse contractors by</h2>
      {near.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {near.map((x) => (
            <li key={x.href}>
              <Link href={x.href} className="inline-block rounded-full bg-brand-navy px-4 py-1.5 text-sm font-medium text-white hover:opacity-90">
                {x.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex flex-wrap items-start gap-2">
        <details className="open:w-full">
          <summary className={summary}>State ({states.length})</summary>
          <div className={panel}>
            <ul className="flex flex-wrap gap-2">
              {states.map((s) => (
                <li key={s.slug}>
                  <Link href={`/contractors/${s.slug}`} className={chip}>
                    {s.name}
                    {count(s.counts.total)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </details>
        <details className="open:w-full">
          <summary className={summary}>City ({cities.length}{cities.length === 60 ? "+" : ""})</summary>
          <div className={panel}>
            <ul className="flex flex-wrap gap-2">
              {cities.map(({ c, s }) => (
                <li key={`${s.slug}/${c.slug}`}>
                  <Link href={`/contractors/${s.slug}/${c.slug}`} className={chip}>
                    {c.name}
                    <span className="ml-1 text-xs text-slate-400">{s.name}</span>
                    {count(c.counts.total)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </details>
        <details className="open:w-full">
          <summary className={summary}>Trade and specialization ({trades.length})</summary>
          <div className={`${panel} max-h-[70vh] overflow-y-auto`}>
            {groups.map(({ m, items }) => (
              <div key={m.slug} className="mb-4 last:mb-0">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{m.name}</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {items.map(({ f, n }) => (
                    <li key={f.slug}>
                      <Link href={facetPath(f)} className={chip}>
                        {f.title}
                        {count(n)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <Link href="/contractors/trade" className="mt-3 inline-block text-sm font-semibold text-brand-accent hover:underline">
              All trades
            </Link>
          </div>
        </details>
        {kinds.length > 0 && (
          <details className="open:w-full">
            <summary className={summary}>Kind of business ({kinds.length})</summary>
            <div className={panel}>
              <ul className="flex flex-wrap gap-2">
                {kinds.map(({ f, n }) => (
                  <li key={f.slug}>
                    <Link href={facetPath(f)} className={chip}>
                      {f.title}
                      {count(n)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
