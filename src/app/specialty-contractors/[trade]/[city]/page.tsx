import { notFound, permanentRedirect } from "next/navigation";
import { facetForSpecialty } from "@/lib/seo-facets";
import { loadIndex } from "@/lib/seo-directory";
import { facetPath } from "@/lib/seo-directory-core";

// The earlier specialty page for one city (/specialty-contractors/flooring/mumbai) is now /contractors/<state>/<city>/<trade>.
export const revalidate = 600;

export default async function SpecialtyCityPage({ params }: { params: Promise<{ trade: string; city: string }> }) {
  const { trade, city } = await params;
  const f = facetForSpecialty(trade);
  if (!f) notFound();
  const idx = await loadIndex();
  for (const st of idx.states.values()) {
    if (st.slug === city && st.counts.byFacet.get(f.slug)) permanentRedirect(`/contractors/${st.slug}/${f.slug}`);
    const c = st.cities.get(city);
    if (c && c.counts.byFacet.get(f.slug)) permanentRedirect(`/contractors/${st.slug}/${c.slug}/${f.slug}`);
  }
  permanentRedirect((idx.national.byFacet.get(f.slug) ?? 0) > 0 ? facetPath(f) : "/contractors/trade");
}
