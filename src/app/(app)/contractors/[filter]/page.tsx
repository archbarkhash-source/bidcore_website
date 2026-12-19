import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import ContractorsList, { type SP } from "@/components/ContractorsList";
import SeoDirectoryPage, { seoMetadata } from "@/components/SeoDirectoryPage";
import { CONTRACTOR_CATEGORIES, categoryOf } from "@/lib/contractor-categories";
import { loadIndex } from "@/lib/seo-directory";
import { resolve } from "@/lib/seo-directory-core";

// /contractors/<one word>: a company-type category (the directory list, filtered), or a state (the search-engine page for it). Two companies' lists never share an address: a category slug is never a state's.
export const dynamic = "force-dynamic"; // signed-in members get real contacts on the category pages: never cache

export const generateStaticParams = () => CONTRACTOR_CATEGORIES.map((c) => ({ filter: c.slug }));

export async function generateMetadata({ params, searchParams }: { params: Promise<{ filter: string }>; searchParams: Promise<SP> }): Promise<Metadata> {
  const slug = (await params).filter;
  const c = categoryOf(slug);
  if (c) {
    const filtered = Object.keys(await searchParams).length > 0; // a filtered or searched copy is not a page of its own
    return { title: c.metaTitle ?? `${c.title} | Bidcore`, description: c.description, alternates: { canonical: `/contractors/${c.slug}` }, ...(filtered ? { robots: { index: false, follow: true } } : {}) };
  }
  const idx = await loadIndex();
  const r = resolve(idx, [slug]);
  if (!r || "redirect" in r) return { title: "Contractors | Bidcore", robots: { index: false, follow: false } };
  return seoMetadata(idx, r.found.spec, 1);
}

export default async function ContractorCategoryPage({ params, searchParams }: { params: Promise<{ filter: string }>; searchParams: Promise<SP> }) {
  const slug = (await params).filter;
  const c = categoryOf(slug);
  if (c) return <ContractorsList sp={await searchParams} basePath={`/contractors/${c.slug}`} preset={c.filter} heading={c.title} intro={c.description} />;
  const idx = await loadIndex();
  const r = resolve(idx, [slug]);
  if (!r) {
    // the earlier address of a city page (/contractors/mumbai) is now /contractors/<state>/<city>
    for (const st of idx.states.values()) if (st.cities.has(slug)) permanentRedirect(`/contractors/${st.slug}/${slug}`);
    notFound();
  }
  if ("redirect" in r) permanentRedirect(r.redirect);
  return <SeoDirectoryPage spec={r.found.spec} page={1} />;
}
