import { notFound } from "next/navigation";
import SeoListingPage, { type LinkGroup } from "@/components/SeoListingPage";
import { listDirectory } from "@/lib/directory";
import { loadListing, listingMetadata } from "@/lib/seo-listing";
import { MIN_INDEXED, cityPath, isIndexable, pageText, resolveWhat, tradePath } from "@/lib/seo-listing-core";

// One company type or one trade inside a city: /contractors/in/mumbai/epc-contractors. Only a type or trade the city really has; anything else is a 404.
export const revalidate = 600;

type P = { params: Promise<{ city: string; what: string }> };

async function load(params: P["params"]) {
  const { city, what } = await params;
  const { places } = await loadListing();
  const place = places.find((x) => x.slug === city);
  const w = place ? resolveWhat(place, what) : null;
  return place && w ? { place, w, what, places } : null;
}

export async function generateMetadata({ params }: P) {
  const x = await load(params);
  if (!x) return { title: "Contractors | Bidcore", robots: { index: false, follow: false } };
  const { place, w, what } = x;
  const text = pageText({ where: place.city, noun: w.title, total: w.n, verified: null, types: [], terms: [] }, "city-what");
  const same = w.n >= place.total; // every company here is of this kind: the city page already says it
  return listingMetadata(text, cityPath(place.slug, what), isIndexable(w.n) && !same, same ? cityPath(place.slug) : cityPath(place.slug, what));
}

export default async function CityWhatPage({ params }: P) {
  const x = await load(params);
  if (!x) notFound();
  const { place, w, what, places } = x;
  const res = await listDirectory({ cityIs: place.city, ...(w.kind === "type" ? { types: [w.type] } : { trades: [w.term] }), page: 1, page_size: 24 }, false);
  const data = res.ok ? res.data : null;
  const total = data?.total ?? w.n;
  // the other trades and types of this city, so every page links to its neighbours
  const groups: LinkGroup[] = [
    { title: `Other company types in ${place.city}`, links: place.types.filter((t) => t.slug !== what && t.n >= MIN_INDEXED && place.total > t.n).map((t) => ({ href: cityPath(place.slug, t.slug), label: `${t.label} companies`, n: t.n })) },
    { title: `Other trades in ${place.city}`, links: place.terms.filter((t) => t.slug !== what && t.n >= MIN_INDEXED && place.total > t.n).slice(0, 24).map((t) => ({ href: cityPath(place.slug, t.slug), label: t.label, n: t.n })) },
    ...(w.kind === "term"
      ? [{ title: `${w.term} in other cities`, links: places.filter((c) => c.slug !== place.slug).flatMap((c) => { const k = c.terms.find((t) => t.slug === what); return k && k.n >= MIN_INDEXED ? [{ href: cityPath(c.slug, what), label: `${w.term} in ${c.city}`, n: k.n }] : []; }).slice(0, 12) }]
      : [{ title: `${w.title} in other cities`, links: places.filter((c) => c.slug !== place.slug).flatMap((c) => { const k = c.types.find((t) => t.slug === what); return k && k.n >= MIN_INDEXED ? [{ href: cityPath(c.slug, what), label: `${w.title} in ${c.city}`, n: k.n }] : []; }).slice(0, 12) }]),
    { title: "Explore", links: [{ href: cityPath(place.slug), label: `All companies in ${place.city}` }, ...(w.kind === "term" ? [{ href: tradePath(what), label: `${w.term} across India` }] : []), { href: "/specialty-contractors", label: "Specialty contractors by trade" }] },
  ];
  const text = pageText({ where: place.city, noun: w.title, total, verified: null, types: [], terms: [] }, "city-what");
  return (
    <SeoListingPage
      crumbs={[{ name: "Home", path: "/" }, { name: "Contractors", path: "/contractors" }, { name: place.city, path: cityPath(place.slug) }, { name: w.title, path: cityPath(place.slug, what) }]}
      path={cityPath(place.slug, what)}
      text={text}
      items={data?.items ?? []}
      total={total}
      browseHref={`/contractors?${new URLSearchParams({ city: place.city, ...(w.kind === "type" ? { type: w.type } : { trade: w.term }) })}`}
      groups={groups}
      listed={`${total} ${w.title} in ${place.city}`}
    />
  );
}
