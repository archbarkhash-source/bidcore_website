import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import { awardBySlug } from "@/lib/awards";
import { getDirectoryCompany } from "@/lib/directory";
import AwardPageView from "@/components/AwardPageView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Award result preview", robots: { index: false, follow: false } };

// The admin's preview of an award result before it is public: the real result page, with a banner. Only the signed-in admin sees it; everyone else gets "not found".
export default async function AwardPreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!adminConfigured() || !isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value)) notFound();
  const a = await awardBySlug((await params).slug, true);
  if (!a) notFound();
  const company = a.company_slug ? await getDirectoryCompany(a.company_slug) : null;
  const banner = (
    <div role="status" className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <strong>Preview.</strong>
      <span>{a.status === "published" ? "This result is public." : "This result is a draft and is not on the public pages. Only you can see this page."}</span>
      <Link href="/admin/awards" className="ml-auto font-semibold underline">
        Back to Award results admin
      </Link>
    </div>
  );
  return <AwardPageView a={a} companyHref={company?.ok ? `/contractor/${company.data.slug}` : null} banner={banner} />;
}
