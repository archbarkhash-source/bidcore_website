import type { Metadata } from "next";
import CompanyPageView from "@/components/CompanyPageView";
import { getDirectoryCompany } from "@/lib/directory";
import { seoDescription, seoOf, seoTitle } from "@/lib/company-seo";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const res = await getDirectoryCompany(slug);
  if (!res.ok) return { title: "Company not found", robots: { index: false, follow: false } };
  const seo = seoOf(res.data);
  const title = seoTitle(seo);
  const description = seoDescription(seo);
  return { title: { absolute: title }, description, alternates: { canonical: `/contractor/${slug}` }, openGraph: { title, description, type: "website", url: `/contractor/${slug}` }, twitter: { card: "summary", title, description } };
}

export default async function CompanyPage({ params }: { params: Promise<{ slug: string }> }) {
  return <CompanyPageView slug={(await params).slug} />;
}
