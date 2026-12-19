import { notFound, permanentRedirect } from "next/navigation";
import { facetOf, facetForPhrase } from "@/lib/seo-facets";
import { loadIndex } from "@/lib/seo-directory";

// The earlier address of a trade or company type in a city (/contractors/in/mumbai/epc-contractors) is now /contractors/<state>/<city>/<trade>.
export const revalidate = 600;

export default async function OldCityWhatPage({ params }: { params: Promise<{ city: string; what: string }> }) {
  const { city, what } = await params;
  const idx = await loadIndex();
  const f = facetOf(what) ?? facetForPhrase(what.replace(/-/g, " "));
  for (const st of idx.states.values()) {
    if (st.slug === city) permanentRedirect(f ? `/contractors/${st.slug}/${f.slug}` : `/contractors/${st.slug}`);
    const c = st.cities.get(city);
    if (c) permanentRedirect(f && c.counts.byFacet.get(f.slug) ? `/contractors/${st.slug}/${c.slug}/${f.slug}` : `/contractors/${st.slug}/${c.slug}`);
  }
  notFound();
}
