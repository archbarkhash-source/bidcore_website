import type { Metadata } from "next";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import ProductLanding from "@/components/product/ProductLanding";
import { SITE_URL } from "@/lib/bidcore-api";
import { PRODUCT_PAGES, getProductPage } from "@/lib/product-pages";

// One statically generated landing page per BidcoreAI product (/products/tender-connect, /products/tender-management, ...). Content: lib/product-pages.ts.
export const dynamicParams = false;

export function generateStaticParams() {
  return PRODUCT_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = getProductPage(slug);
  if (!page) return {};
  const path = `/products/${page.slug}`;
  return {
    title: page.metaTitle,
    description: page.metaDescription,
    alternates: { canonical: path },
    openGraph: { title: page.metaTitle, description: page.metaDescription, url: `${SITE_URL}${path}`, type: "website", siteName: "Bidcore", locale: "en_IN" },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = getProductPage(slug);
  if (!page) notFound();
  // what the page is, for search engines: no ratings or prices are claimed
  const ld = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `BidcoreAI ${page.name}`,
    description: page.metaDescription,
    url: `${SITE_URL}/products/${page.slug}`,
    applicationCategory: "BusinessApplication",
    publisher: { "@type": "Organization", name: "Bidcore", url: SITE_URL },
  };
  return (
    <>
      <JsonLd data={ld} />
      <ProductLanding page={page} />
    </>
  );
}
