import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SeoListingPage from "@/components/SeoListingPage";
import { companiesOf, loadIndex } from "@/lib/seo-directory";
import { PAGE_SIZE, countOf, crumbsOf, factsOf, linksOf, pathOf, textOf, treatmentOf, type SeoIndex, type Spec } from "@/lib/seo-directory-core";

// One search-engine directory page (see seo-directory-core.ts): the head and the body, shared by every address that means one.
const selfPath = (spec: Spec, page: number) => `${pathOf(spec)}${page > 1 ? `/page/${page}` : ""}`;

export function seoMetadata(idx: SeoIndex, spec: Spec, page: number): Metadata {
  const text = textOf(idx, spec, page);
  const n = countOf(idx, spec);
  const self = selfPath(spec, page);
  return {
    title: { absolute: text.title },
    description: text.description,
    alternates: { canonical: self },
    ...(treatmentOf(n) !== "index" ? { robots: { index: false, follow: true } } : {}),
    openGraph: { title: text.title, description: text.description, type: "website", siteName: "Bidcore", locale: "en_IN", url: self },
  };
}

export default async function SeoDirectoryPage({ spec, page }: { spec: Spec; page: number }) {
  const idx = await loadIndex();
  const total = countOf(idx, spec);
  if (total <= 0 || (page - 1) * PAGE_SIZE >= total) notFound();
  const data = await companiesOf(spec, page);
  const text = textOf(idx, spec, page);
  const path = pathOf(spec);
  const trade = spec.kind === "facet" || spec.kind === "state-facet" || spec.kind === "city-facet" ? spec.facet : null;
  const where = spec.kind === "city" || spec.kind === "city-facet" ? spec.city.name : spec.kind === "state" || spec.kind === "state-facet" ? spec.state.name : "India";
  const qs = new URLSearchParams();
  if (spec.kind === "city" || spec.kind === "city-facet") qs.set("city", spec.city.name);
  if (spec.kind === "state" || spec.kind === "state-facet") qs.set("state", spec.state.name);
  if (trade) qs.set(trade.kind === "type" ? "type" : "q", trade.kind === "type" ? trade.types[0] : trade.noun.replace(/ contractors$/, ""));
  const crumbs = crumbsOf(spec);
  return (
    <SeoListingPage
      crumbs={page > 1 ? [...crumbs.slice(0, -1), crumbs[crumbs.length - 1], { name: `Page ${page}`, path: selfPath(spec, page) }] : crumbs}
      path={selfPath(spec, page)}
      text={text}
      items={data?.items ?? []}
      total={total}
      browseHref={`/contractors?${qs.toString()}`}
      groups={linksOf(idx, spec)}
      listed={trade ? `${total} ${trade.title} in ${where}` : `${total} ${total === 1 ? "company" : "companies"} in ${where}`}
      facts={factsOf(spec)}
      pagination={{ page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), basePath: path }}
    />
  );
}
