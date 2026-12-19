import type { Metadata } from "next";
import Link from "next/link";
import JsonLd, { breadcrumbLd } from "@/components/JsonLd";
import HideSiteCrumbs from "@/components/HideSiteCrumbs";
import { SITE_URL } from "@/lib/bidcore-api";
import { FACETS, MAIN_CATEGORIES } from "@/lib/seo-facets";
import { loadIndex } from "@/lib/seo-directory";
import { facetPath, treatmentOf } from "@/lib/seo-directory-core";

// Every trade and company type that has a listed company, by main category: a crawlable way into the trade pages.
export const revalidate = 600;

export const metadata: Metadata = {
  title: "Contractors by Trade in India | Bidcore",
  description: "Find contractors by trade in India: civil, interior, electrical, mechanical, plumbing, fire protection, structural steel, infrastructure, finishes and more. Open a trade to see the companies listed.",
  alternates: { canonical: "/contractors/trade" },
};

export default async function TradesPage() {
  const idx = await loadIndex();
  const groups = MAIN_CATEGORIES.map((c) => ({
    ...c,
    items: FACETS.filter((f) => f.category === c.name && (idx.national.byFacet.get(f.slug) ?? 0) > 0).map((f) => ({ f, n: idx.national.byFacet.get(f.slug) ?? 0 })),
  })).filter((g) => g.items.length > 0);
  const crumbs = [{ name: "Home", path: "/" }, { name: "Contractors", path: "/contractors" }, { name: "Trades", path: "/contractors/trade" }];
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:max-w-6xl">
      <HideSiteCrumbs />
      <JsonLd data={[breadcrumbLd(SITE_URL, crumbs)]} />
      <nav aria-label="Breadcrumb" data-own-crumbs className="text-sm text-slate-500">
        <Link href="/" className="hover:text-brand-accent">Home</Link> {" > "} <Link href="/contractors" className="hover:text-brand-accent">Contractors</Link> {" > "} <span className="text-slate-800">Trades</span>
      </nav>
      <h1 className="mt-3 text-3xl font-bold text-brand-navy sm:text-4xl">Contractors by trade in India</h1>
      <p className="mt-3 max-w-3xl text-slate-600">Choose a trade to see the companies that list it, then narrow by state or city. Only trades with at least one listed company are shown.</p>
      {groups.length === 0 && <p className="mt-6 text-slate-600">No trades can be shown right now. <Link href="/contractors" className="font-semibold text-brand-accent hover:underline">Search the directory</Link>.</p>}
      {groups.map((g) => (
        <section key={g.slug} className="mt-8">
          <h2 className="text-xl font-semibold text-slate-900">{g.name}</h2>
          <p className="text-sm text-slate-500">{g.blurb}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {g.items.map(({ f, n }) => (
              <li key={f.slug}>
                <Link href={facetPath(f)} className="inline-block rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm text-slate-700 hover:border-brand-navy hover:text-brand-navy" data-thin={treatmentOf(n) !== "index" ? "1" : undefined}>
                  {f.title}
                  <span className="ml-1.5 text-slate-400">{n}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
