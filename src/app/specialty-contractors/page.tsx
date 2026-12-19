import type { Metadata } from "next";
import Link from "next/link";
import JsonLd, { breadcrumbLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/bidcore-api";
import { facetForSpecialty } from "@/lib/seo-facets";
import { loadIndex } from "@/lib/seo-directory";
import { facetPath } from "@/lib/seo-directory-core";
import { GROUP_ORDER, SPECIALTY_PAGES, contractorsOf } from "@/lib/specialty-trades";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Specialty Contractors by Trade in India | Bidcore",
  description:
    "Find specialty contractors and vendors in India by trade: flooring, waterproofing, epoxy, tiling, painting, false ceiling, MEP, electrical, plumbing, HVAC, fire fighting, interiors, facade and more.",
  alternates: { canonical: "/specialty-contractors" },
};

export default async function SpecialtyContractorsPage() {
  const idx = await loadIndex();
  // each trade's page is the directory page of the trade (/contractors/trade/...), its cities the busiest city pages of that trade
  const where = (slug: string) => {
    const f = facetForSpecialty(slug);
    if (!f || !(idx.national.byFacet.get(f.slug) ?? 0)) return null;
    const cities = [...idx.states.values()]
      .flatMap((st) => [...st.cities.values()].map((c) => ({ c, st, n: c.counts.byFacet.get(f.slug) ?? 0 })))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n || a.c.name.localeCompare(b.c.name))
      .slice(0, 3)
      .map((x) => ({ slug: x.c.slug, name: x.c.name, href: `/contractors/${x.st.slug}/${x.c.slug}/${f.slug}` }));
    return { href: facetPath(f), cities };
  };
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:max-w-6xl">
      <JsonLd
        data={[
          breadcrumbLd(SITE_URL, [
            { name: "Home", path: "/" },
            { name: "Specialty Contractors", path: "/specialty-contractors" },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: "Specialty contractors by trade",
            itemListElement: SPECIALTY_PAGES.flatMap((p) => { const w = where(p.slug); return w ? [{ p, w }] : []; }).map(({ p, w }, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}${w.href}`, name: contractorsOf(p) })),
          },
        ]}
      />
      <h1 className="text-3xl font-bold text-brand-navy sm:text-4xl">Find Specialty Contractors and Vendors in India</h1>
      <p className="mt-3 max-w-3xl text-slate-600">
        Specialty contractors do one trade well: flooring, waterproofing, electrical, plumbing, interiors and more. Choose a trade to see the companies listed on Bidcore, open their profiles and ask for a quotation.
      </p>
      {GROUP_ORDER.map((group) => {
        const pages = SPECIALTY_PAGES.filter((p) => p.group === group);
        if (!pages.length) return null;
        return (
          <section key={group} className="mt-8" aria-labelledby={`g-${group}`}>
            <h2 id={`g-${group}`} className="text-xl font-semibold text-slate-900">
              {group}
            </h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {pages.map((p) => {
                const w = where(p.slug);
                return (
                  <li key={p.slug} className="rounded-lg border border-slate-200 bg-white p-4">
                    <h3 className="font-semibold text-brand-navy">
                      {w ? ( // a trade nobody has listed has no page: it is not linked
                        <Link href={w.href} className="hover:underline">
                          {contractorsOf(p)}
                        </Link>
                      ) : (
                        contractorsOf(p)
                      )}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">{p.what.charAt(0).toUpperCase() + p.what.slice(1)}.</p>
                    {w && w.cities.length > 0 && (
                      <p className="mt-2 text-xs text-slate-500">
                        {w.cities.map((c, i) => (
                          <span key={c.slug}>
                            {i > 0 && " · "}
                            <Link href={c.href} className="hover:text-brand-accent hover:underline">
                              {c.name}
                            </Link>
                          </span>
                        ))}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <p className="mt-8 text-sm text-slate-600">
        Do you do one of these trades?{" "}
        <Link href="/add-company" className="font-semibold text-brand-accent hover:underline">
          List your company free
        </Link>{" "}
        so builders and contractors can find you.
      </p>
    </div>
  );
}
