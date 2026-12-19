import { notFound, permanentRedirect } from "next/navigation";
import { loadIndex } from "@/lib/seo-directory";

// The earlier address of a city page (/contractors/in/mumbai) is now /contractors/<state>/<city>.
export const revalidate = 600;

export default async function OldCityPage({ params }: { params: Promise<{ city: string }> }) {
  const slug = (await params).city;
  const idx = await loadIndex();
  for (const st of idx.states.values()) {
    if (st.slug === slug) permanentRedirect(`/contractors/${st.slug}`);
    const c = st.cities.get(slug);
    if (c) permanentRedirect(`/contractors/${st.slug}/${c.slug}`);
  }
  notFound();
}
