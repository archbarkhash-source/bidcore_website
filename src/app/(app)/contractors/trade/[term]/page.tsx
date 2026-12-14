import { notFound } from "next/navigation";
import SeoListingPage, { type LinkGroup } from "@/components/SeoListingPage";
import { listDirectory } from "@/lib/directory";
import { loadListing, listingMetadata } from "@/lib/seo-listing";
import { MIN_INDEXED, cityPath, headline, isIndexable, pageText, tradePath } from "@/lib/seo-listing-core";

// One trade or kind of work over the whole country: /contractors/trade/infrastructure. Specialty trades (flooring, waterproofing ...) keep their own pages under /specialty-contractors.
export const revalidate = 600;

type P = { params: Promise<{ term: string }> };

async function load(params: P["params"]) {
  const { term } = await params;
  const { terms, places } = await loadListing();
  const t = terms.find((x) => x.slug === term);
  return t ? { t, places } : null;
}

export async function generateMetadata({ params }: P) {
  const x = await load(params);
  if (!x) return { title: "Contractors | Bidcore", robots: { index: false, follow: false } };
  const noun = `${headline(x.t.label)} Companies`;
  return listingMetadata(pageText({ where: "India", noun, total: x.t.n, verified: null, types: [], terms: [] }, "trade"), tradePath(x.t.slug), isIndexable(x.t.n));
}

export default async function TradePage({ params }: P) {
  const x = await load(params);
  if (!x) notFound();
  const { t, places } = x;
  const noun = `${headline(t.label)} Companies`;
  const res = await listDirectory({ trades: [t.label], page: 1, page_size: 24 }, false);
  const data = res.ok ? res.data : null;
  const total = data?.total ?? t.n;
  const cities = places.flatMap((c) => { const k = c.terms.find((y) => y.slug === t.slug); return k ? [{ c, n: k.n }] : []; }).sort((a, b) => b.n - a.n);
  const groups: LinkGroup[] = [
    { title: `${headline(t.label)} companies by city`, links: cities.slice(0, 30).map(({ c, n }) => ({ href: n >= MIN_INDEXED ? cityPath(c.slug, t.slug) : cityPath(c.slug), label: `${headline(t.label)} in ${c.city}`, n })) },
    { title: "Explore", links: [{ href: "/specialty-contractors", label: "Specialty contractors by trade" }, { href: "/contractors", label: "All contractors" }] },
  ];
  return (
    <SeoListingPage
      crumbs={[{ name: "Home", path: "/" }, { name: "Contractors", path: "/contractors" }, { name: noun, path: tradePath(t.slug) }]}
      path={tradePath(t.slug)}
      text={pageText({ where: "India", noun, total, verified: null, types: [], terms: [] }, "trade")}
      items={data?.items ?? []}
      total={total}
      browseHref={`/contractors?${new URLSearchParams({ trade: t.label })}`}
      groups={groups}
      listed={`${total} ${noun} in India`}
    />
  );
}
