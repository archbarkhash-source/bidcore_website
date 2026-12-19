import { notFound, permanentRedirect } from "next/navigation";
import { facetForSpecialty } from "@/lib/seo-facets";
import { loadIndex } from "@/lib/seo-directory";
import { facetPath } from "@/lib/seo-directory-core";

// The earlier specialty-trade page (/specialty-contractors/flooring) is now the trade's directory page (/contractors/trade/flooring-contractors).
export const revalidate = 600;

export default async function SpecialtyTradePage({ params }: { params: Promise<{ trade: string }> }) {
  const f = facetForSpecialty((await params).trade);
  if (!f) notFound();
  const idx = await loadIndex();
  permanentRedirect((idx.national.byFacet.get(f.slug) ?? 0) > 0 ? facetPath(f) : "/contractors/trade");
}
