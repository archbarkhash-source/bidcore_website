import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import AdminLogin from "@/components/admin/AdminLogin";
import AdminTabs from "@/components/admin/AdminTabs";
import Acquisition from "@/components/admin/Acquisition";
import { SITE_URL } from "@/lib/bidcore-api";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Acquisition dashboard", robots: { index: false, follow: false } };

// Owner-only, with the same sign-in as the other admin screens.
export default async function AdminAcquisitionPage() {
  if (!adminConfigured()) notFound();
  const signedIn = isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Acquisition dashboard</h1>
      {signedIn ? (
        <>
          <AdminTabs current="/admin/acquisition" />
          <Acquisition site={SITE_URL} />
        </>
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}
