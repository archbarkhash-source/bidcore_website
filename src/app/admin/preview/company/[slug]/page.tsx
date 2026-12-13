import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import { getDirectoryCompany } from "@/lib/directory";
import CompanyPageView from "@/components/CompanyPageView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Company preview", robots: { index: false, follow: false } };

// The admin's preview of a company page, a draft included: the real company page, with a banner. Only the signed-in admin sees it; everyone else gets "not found".
export default async function CompanyPreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!adminConfigured() || !isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value)) notFound();
  const { slug } = await params;
  const res = await getDirectoryCompany(slug, true);
  if (!res.ok) notFound();
  const banner = (
    <div role="status" className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <strong>Preview.</strong>
      <span>This is how the company page looks. A draft is not on the public pages: only you can see this page. Contact and enquiry buttons are switched off here.</span>
      <Link href={`/admin/companies`} className="ml-auto font-semibold underline">
        Back to Companies admin
      </Link>
    </div>
  );
  return <CompanyPageView slug={slug} preview banner={banner} />;
}
