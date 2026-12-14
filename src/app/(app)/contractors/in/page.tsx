import type { Metadata } from "next";
import Link from "next/link";
import JsonLd, { breadcrumbLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/bidcore-api";
import { loadListing } from "@/lib/seo-listing";
import { MIN_INDEXED, cityPath, statePath } from "@/lib/seo-listing-core";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Contractors by City and State in India | Bidcore",
  description: "Find contractors and construction companies in every Indian city and state listed on Bidcore: general, EPC, subcontractors, suppliers and more. Compare profiles and invite companies to quote.",
  alternates: { canonical: "/contractors/in" },
};

export default async function ContractorsByPlace() {
  const { regions, places } = await loadListing();
  const crumbs = [{ name: "Home", path: "/" }, { name: "Contractors", path: "/contractors" }, { name: "By city and state", path: "/contractors/in" }];
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:max-w-6xl">
      <JsonLd data={[breadcrumbLd(SITE_URL, crumbs), { "@context": "https://schema.org", "@type": "ItemList", name: "Contractors by city", itemListElement: places.filter((p) => p.total >= MIN_INDEXED).map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}${cityPath(p.slug)}`, name: `Contractors in ${p.city}` })) }]} />
      <h1 className="text-3xl font-bold text-brand-navy sm:text-4xl">Find Contractors by City and State</h1>
      <p className="mt-3 max-w-3xl text-slate-600">
        {places.reduce((n, p) => n + p.total, 0)} contractors and construction companies are listed on Bidcore across {places.length} {places.length === 1 ? "city" : "cities"} in {regions.length} {regions.length === 1 ? "state" : "states"}. Choose a place to see its companies by type and trade.
      </p>
      {regions.map((g) => (
        <section key={g.slug} className="mt-8">
          <h2 className="text-xl font-semibold text-slate-900">
            {g.total >= MIN_INDEXED && g.cities.length > 1 ? <Link href={statePath(g.slug)} className="hover:text-brand-accent">{g.state}</Link> : g.state}
            <span className="ml-2 text-sm font-normal text-slate-500">{g.total} {g.total === 1 ? "company" : "companies"}</span>
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {g.cities.map((c) => (
              <li key={c.slug}>
                {c.total >= MIN_INDEXED ? ( // a city with fewer companies has a page kept out of search results: shown, not linked
                  <Link href={cityPath(c.slug)} className="inline-block rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm text-slate-700 hover:border-brand-navy hover:text-brand-navy">
                    {c.city} <span className="ml-1 text-slate-400">{c.total}</span>
                  </Link>
                ) : (
                  <span className="inline-block rounded-full border border-slate-200 px-4 py-1.5 text-sm text-slate-500">
                    {c.city} <span className="ml-1 text-slate-400">{c.total}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
