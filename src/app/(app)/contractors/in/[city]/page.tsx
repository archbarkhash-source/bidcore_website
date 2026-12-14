import { notFound } from "next/navigation";
import SeoListingPage, { type LinkGroup } from "@/components/SeoListingPage";
import { listDirectory } from "@/lib/directory";
import { loadListing, listingMetadata } from "@/lib/seo-listing";
import { MIN_INDEXED, cityPath, isIndexable, pageText, statePath, tradePath, type Place } from "@/lib/seo-listing-core";

// A search-result page for every city that has listed companies: /contractors/in/mumbai. New cities appear by themselves (the page is rebuilt every 10 minutes).
export const revalidate = 600;

const scopeOf = (p: Place) => ({ where: p.city, noun: "Contractors and Construction Companies", total: p.total, verified: p.verified, types: p.types, terms: p.terms, state: p.state });

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  const { places } = await loadListing();
  const p = places.find((x) => x.slug === city);
  if (!p) return { title: "Contractors | Bidcore", robots: { index: false, follow: false } };
  return listingMetadata(pageText(scopeOf(p), "city"), cityPath(p.slug), isIndexable(p.total));
}

export default async function CityPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  const { places, regions } = await loadListing();
  const p = places.find((x) => x.slug === city);
  if (!p) notFound();
  const res = await listDirectory({ cityIs: p.city, page: 1, page_size: 24 }, false);
  const data = res.ok ? res.data : null;
  const text = pageText(scopeOf(p), "city");
  const region = regions.find((g) => g.cities.some((c) => c.slug === p.slug));
  const groups: LinkGroup[] = [
    { title: `Company types in ${p.city}`, links: p.types.filter((t) => p.total > t.n && t.n >= MIN_INDEXED).map((t) => ({ href: cityPath(p.slug, t.slug), label: `${t.label} companies`, n: t.n })) },
    { title: `Trades and work in ${p.city}`, links: p.terms.filter((t) => p.total > t.n && t.n >= MIN_INDEXED).slice(0, 30).map((t) => ({ href: cityPath(p.slug, t.slug), label: t.label, n: t.n })) },
    {
      title: region ? `More cities in ${region.state}` : "More cities",
      links: (region?.cities ?? places).filter((c) => c.slug !== p.slug && c.total >= MIN_INDEXED).slice(0, 20).map((c) => ({ href: cityPath(c.slug), label: `Contractors in ${c.city}`, n: c.total })),
    },
    {
      title: "Explore",
      links: [
        ...(region && region.cities.length > 1 && region.total >= MIN_INDEXED ? [{ href: statePath(region.slug), label: `All of ${region.state}` }] : []),
        { href: "/specialty-contractors", label: "Specialty contractors by trade" },
        { href: "/contractors", label: "All contractors" },
        { href: tradePath(p.terms[0]?.slug ?? ""), label: p.terms[0] ? `${p.terms[0].label} in India` : "" },
      ].filter((l) => l.label && !l.href.endsWith("/")),
    },
  ];
  return (
    <SeoListingPage
      crumbs={[{ name: "Home", path: "/" }, { name: "Contractors", path: "/contractors" }, { name: p.city, path: cityPath(p.slug) }]}
      path={cityPath(p.slug)}
      text={text}
      items={data?.items ?? []}
      total={data?.total ?? p.total}
      browseHref={`/contractors?${new URLSearchParams({ city: p.city })}`}
      groups={groups}
      listed={`${data?.total ?? p.total} ${(data?.total ?? p.total) === 1 ? "company" : "companies"} in ${p.city}`}
    />
  );
}
