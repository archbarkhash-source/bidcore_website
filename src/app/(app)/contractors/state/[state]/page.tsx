import { notFound } from "next/navigation";
import SeoListingPage, { type LinkGroup } from "@/components/SeoListingPage";
import { listDirectory } from "@/lib/directory";
import { loadListing, listingMetadata } from "@/lib/seo-listing";
import { MIN_INDEXED, cityPath, isIndexable, pageText, statePath, tradePath, type Region } from "@/lib/seo-listing-core";

// A state: /contractors/state/maharashtra. A state with one city is the page of that city (named as its canonical address).
export const revalidate = 600;

const scopeOf = (g: Region) => ({ where: g.state, noun: "Contractors and Construction Companies", total: g.total, verified: g.verified, types: g.types, terms: g.terms });

export async function generateMetadata({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  const { regions } = await loadListing();
  const g = regions.find((x) => x.slug === state);
  if (!g) return { title: "Contractors | Bidcore", robots: { index: false, follow: false } };
  const one = g.cities.length === 1;
  return listingMetadata(pageText(scopeOf(g), "state"), statePath(g.slug), isIndexable(g.total) && !one, one ? cityPath(g.cities[0].slug) : statePath(g.slug));
}

export default async function StatePage({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  const { regions } = await loadListing();
  const g = regions.find((x) => x.slug === state);
  if (!g) notFound();
  const res = await listDirectory({ state: g.state, page: 1, page_size: 24 }, false);
  const data = res.ok ? res.data : null;
  const groups: LinkGroup[] = [
    { title: `Cities in ${g.state}`, links: g.cities.filter((c) => c.total >= MIN_INDEXED).map((c) => ({ href: cityPath(c.slug), label: `Contractors in ${c.city}`, n: c.total })) },
    { title: `Trades and work in ${g.state}`, links: g.terms.filter((t) => t.n >= MIN_INDEXED).slice(0, 30).map((t) => ({ href: tradePath(t.slug), label: t.label, n: t.n })) },
    { title: "Other states", links: (await loadListing()).regions.filter((x) => x.slug !== g.slug && x.total >= MIN_INDEXED).slice(0, 20).map((x) => ({ href: statePath(x.slug), label: `Contractors in ${x.state}`, n: x.total })) },
  ];
  return (
    <SeoListingPage
      crumbs={[{ name: "Home", path: "/" }, { name: "Contractors", path: "/contractors" }, { name: g.state, path: statePath(g.slug) }]}
      path={statePath(g.slug)}
      text={pageText(scopeOf(g), "state")}
      items={data?.items ?? []}
      total={data?.total ?? g.total}
      browseHref={`/contractors?${new URLSearchParams({ state: g.state })}`}
      groups={groups}
      listed={`${data?.total ?? g.total} ${(data?.total ?? g.total) === 1 ? "company" : "companies"} in ${g.state}`}
    />
  );
}
