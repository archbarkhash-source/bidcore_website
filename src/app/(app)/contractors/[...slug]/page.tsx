import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import SeoDirectoryPage, { seoMetadata } from "@/components/SeoDirectoryPage";
import { loadIndex } from "@/lib/seo-directory";
import { resolve } from "@/lib/seo-directory-core";

// /contractors/<state>/<city>/<trade> and the pages above it (see seo-directory-core.ts for the addresses). Made from the directory on request and kept for ten minutes; an address that
// means nothing, or a place or trade without a listed company, answers 404.
export const revalidate = 600;

type P = { params: Promise<{ slug: string[] }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const r = resolve(await loadIndex(), (await params).slug);
  if (!r || "redirect" in r) return { title: "Contractors | Bidcore", robots: { index: false, follow: false } };
  return seoMetadata(await loadIndex(), r.found.spec, r.found.page);
}

export default async function ContractorsPlacePage({ params }: P) {
  const r = resolve(await loadIndex(), (await params).slug);
  if (!r) notFound();
  if ("redirect" in r) permanentRedirect(r.redirect);
  return <SeoDirectoryPage spec={r.found.spec} page={r.found.page} />;
}
