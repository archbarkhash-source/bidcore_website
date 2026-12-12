import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import AdminLogin from "@/components/admin/AdminLogin";
import AdminTabs from "@/components/admin/AdminTabs";
import AwardAdmin from "@/components/admin/AwardAdmin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tender award results", robots: { index: false, follow: false } };

// Owner-only, with the same sign-in as the other admin screens.
export default async function AdminAwardsPage() {
  if (!adminConfigured()) notFound();
  const signedIn = isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Tender award results</h1>
      {signedIn ? (
        <>
          <AdminTabs current="/admin/awards" />
          <p className="mt-3 text-sm text-slate-600">
            Publish who won a government tender and for how much, as the department&apos;s award notice says. A new award is saved as a draft; publish it when it is checked. Published awards are listed on the
            public Tender Award Results page, and on the winning company&apos;s page when you give its Bidcore profile address.
          </p>
          <AwardAdmin />
        </>
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}
