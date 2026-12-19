import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import SeoDirectoryPage, { seoMetadata } from "@/components/SeoDirectoryPage";
import { facetForOldTerm } from "@/lib/seo-facets";
import { loadIndex } from "@/lib/seo-directory";
import { resolve } from "@/lib/seo-directory-core";

// A trade across India: /contractors/trade/civil-contractors. An address from the earlier pages (/contractors/trade/highways) that means one trade goes to that trade's page.
export const revalidate = 600;

type P = { params: Promise<{ term: string }> };

const oldWord = (term: string) => facetForOldTerm(term.replace(/-/g, " "));

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const idx = await loadIndex();
  const r = resolve(idx, ["trade", (await params).term]);
  if (!r || "redirect" in r) return { title: "Contractors | Bidcore", robots: { index: false, follow: false } };
  return seoMetadata(idx, r.found.spec, 1);
}

export default async function TradePage({ params }: P) {
  const term = (await params).term;
  const idx = await loadIndex();
  const r = resolve(idx, ["trade", term]);
  if (!r) {
    const f = oldWord(term);
    if (f && f.slug !== term) permanentRedirect(f.kind === "type" ? `/contractors/${f.slug}` : (idx.national.byFacet.get(f.slug) ?? 0) > 0 ? `/contractors/trade/${f.slug}` : "/contractors/trade");
    notFound();
  }
  if ("redirect" in r) permanentRedirect(r.redirect);
  return <SeoDirectoryPage spec={r.found.spec} page={1} />;
}
