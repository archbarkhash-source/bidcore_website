import type { Metadata } from "next";
import CompanyPageView from "@/components/CompanyPageView";
import { getDirectoryCompany } from "@/lib/directory";
import { typeLabel } from "@/lib/directory-core";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const res = await getDirectoryCompany(slug);
  if (!res.ok) return { title: "Company not found", robots: { index: false, follow: false } };
  return { title: `${res.data.name} | Bidcore`, description: `${res.data.name}: ${[typeLabel(res.data.type), res.data.city].filter(Boolean).join(", ")} on Bidcore`, alternates: { canonical: `/contractor/${slug}` } };
}

export default async function CompanyPage({ params }: { params: Promise<{ slug: string }> }) {
  return <CompanyPageView slug={(await params).slug} />;
}
