import type { Metadata } from "next";
import { notFound } from "next/navigation";
import JsonLd, { breadcrumbLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/bidcore-api";
import { awardBySlug } from "@/lib/awards";
import { awardValueText } from "@/lib/awards-core";
import AwardPageView from "@/components/AwardPageView";
import { getDirectoryCompany } from "@/lib/directory";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = await awardBySlug((await params).slug);
  if (!a) return { title: "Tender result not found", robots: { index: false, follow: false } };
  const where = [a.city, a.state].filter(Boolean).join(", ");
  const description =
    a.outcome === "cancelled"
      ? `${a.title}${where ? `, ${where}` : ""}: the tender by ${a.authority} was cancelled or re-tendered.`
      : `${a.title}${where ? `, ${where}` : ""}: awarded to ${a.awarded_to} by ${a.authority}${a.award_value !== null ? ` for ${awardValueText(a.award_value)}` : ""}${a.bids.length ? `, from ${a.bids.length} bids` : ""}.`;
  const title = a.outcome === "cancelled" ? `${a.title} | Tender Result | Bidcore` : `${a.title} | Awarded to ${a.awarded_to} | Bidcore`;
  return { title: title.slice(0, 160), description, alternates: { canonical: `/award-results/${a.slug}` }, openGraph: { title: a.title, description, type: "article", siteName: "Bidcore", locale: "en_IN" } };
}

export default async function AwardResultPage({ params }: { params: Promise<{ slug: string }> }) {
  const a = await awardBySlug((await params).slug);
  if (!a) notFound();
  const company = a.company_slug ? await getDirectoryCompany(a.company_slug) : null;
  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd(SITE_URL, [
            { name: "Home", path: "/" },
            { name: "Tender Award Results", path: "/award-results" },
            { name: a.title, path: `/award-results/${a.slug}` },
          ]),
          { "@context": "https://schema.org", "@type": "WebPage", name: a.title, url: `${SITE_URL}/award-results/${a.slug}`, dateModified: a.updated_at },
        ]}
      />
      <AwardPageView a={a} companyHref={company?.ok ? `/contractor/${company.data.slug}` : null} />
    </>
  );
}
