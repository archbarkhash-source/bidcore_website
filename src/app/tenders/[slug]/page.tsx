import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { SITE_URL } from "@/lib/bidcore-api";
import { getTender } from "@/lib/site-tenders";
import { MOVED_TENDERS } from "@/lib/moved-tenders";
import TenderPageView from "@/components/TenderPageView";
import { getTenderContact } from "@/lib/tender-contact";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const res = await getTender(slug);
  if (!res.ok) return { title: "Tender not found", robots: { index: false, follow: false } };
  const t = res.data;
  const where = t.location ? ` in ${t.location}` : "";
  const description = (t.summary ?? `${t.title}${where}`).replace(/\s+/g, " ").slice(0, 200);
  const url = `/tenders/${t.canonical_slug}`;
  return {
    title: `${t.title}${where} | Tender ${t.reference_no ?? ""}`.trim(),
    description,
    alternates: { canonical: url },
    openGraph: { title: t.title, description, url: `${SITE_URL}${url}`, type: "article" },
    robots: { index: true, follow: true },
  };
}

export default async function TenderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await getTender(slug);
  if (!res.ok) {
    const moved = Object.hasOwn(MOVED_TENDERS, slug) ? MOVED_TENDERS[slug] : null;
    if (moved && (await getTender(moved)).ok) permanentRedirect(`/tenders/${moved}`);
    notFound(); // withdrawn, draft, private and unknown tenders all look the same
  }
  const t = res.data;
  if (t.canonical_slug !== slug) permanentRedirect(`/tenders/${t.canonical_slug}`);
  const next = `/tenders/${t.canonical_slug}`;
  const contact = await getTenderContact(t.canonical_slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: t.title,
    description: t.summary ?? undefined,
    datePublished: t.published_at ?? undefined,
    dateModified: t.amended_at ?? t.published_at ?? undefined,
    url: `${SITE_URL}${next}`,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <TenderPageView t={t} contact={contact} />
    </>
  );
}
