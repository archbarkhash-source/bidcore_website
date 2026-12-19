import Link from "next/link";
import { FACETS } from "@/lib/seo-facets";
import { loadIndex } from "@/lib/seo-directory";
import { facetPath } from "@/lib/seo-directory-core";

// Crawlable links from the main directory page into the state and trade pages (search engines do not use the filter form).
export default async function DirectoryBrowse() {
  const idx = await loadIndex();
  const states = [...idx.states.values()].filter((s) => s.counts.total > 0).sort((a, b) => b.counts.total - a.counts.total || a.name.localeCompare(b.name));
  const trades = FACETS.filter((f) => f.kind === "trade").map((f) => ({ f, n: idx.national.byFacet.get(f.slug) ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || a.f.title.localeCompare(b.f.title)).slice(0, 24);
  if (!states.length && !trades.length) return null;
  const chip = "inline-block rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm text-slate-700 hover:border-brand-navy hover:text-brand-navy";
  return (
    <section className="mx-auto max-w-5xl px-4 pb-10 sm:px-6 lg:max-w-6xl" aria-label="Browse the directory">
      {states.length > 0 && (
        <>
          <h2 className="text-xl font-semibold text-slate-900">Contractors by state</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {states.map((s) => (
              <li key={s.slug}>
                <Link href={`/contractors/${s.slug}`} className={chip}>
                  {s.name}
                  <span className="ml-1.5 text-slate-400">{s.counts.total}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {trades.length > 0 && (
        <>
          <h2 className="mt-8 text-xl font-semibold text-slate-900">Contractors by trade</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {trades.map(({ f, n }) => (
              <li key={f.slug}>
                <Link href={facetPath(f)} className={chip}>
                  {f.title}
                  <span className="ml-1.5 text-slate-400">{n}</span>
                </Link>
              </li>
            ))}
            <li>
              <Link href="/contractors/trade" className="inline-block px-3 py-1.5 text-sm font-semibold text-brand-accent hover:underline">
                All trades
              </Link>
            </li>
          </ul>
        </>
      )}
    </section>
  );
}
