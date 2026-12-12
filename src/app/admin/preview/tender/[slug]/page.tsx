import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import { getTender } from "@/lib/site-tenders";
import { getTenderContact } from "@/lib/tender-contact";
import { db } from "@/lib/db";
import TenderPageView from "@/components/TenderPageView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tender preview", robots: { index: false, follow: false } };

// The admin's preview of a tender before it is public: the real tender page, with a banner. Draft, published and withdrawn tenders can all be previewed. Only the signed-in admin sees it; everyone else gets "not found".
export default async function TenderPreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!adminConfigured() || !isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value)) notFound();
  const { slug } = await params;
  const res = await getTender(slug, true);
  if (!res.ok) notFound();
  const status = (await db.$queryRawUnsafe<{ status: string }[]>(`SELECT status FROM site_tenders WHERE slug = $1`, slug))[0]?.status ?? "";
  const contact = await getTenderContact(slug, true);
  const label = status === "published" ? "published" : status === "draft" ? "a draft" : "withdrawn";
  const banner = (
    <div role="status" className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <strong>Preview.</strong>
      <span>{status === "published" ? "This tender is public." : `This tender is ${label} and is not on the public pages. Only you can see this page.`}</span>
      <Link href="/admin/tenders" className="ml-auto font-semibold underline">
        Back to Tenders admin
      </Link>
    </div>
  );
  return <TenderPageView t={res.data} contact={contact} banner={banner} />;
}
