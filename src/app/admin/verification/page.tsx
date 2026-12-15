import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import AdminLogin from "@/components/admin/AdminLogin";
import AdminTabs from "@/components/admin/AdminTabs";
import CompanyVerification from "@/components/admin/CompanyVerification";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Company verification", robots: { index: false, follow: false } };

// Owner-only, with the same sign-in as the other admin screens.
export default async function AdminVerificationPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  if (!adminConfigured()) notFound();
  const rawQ = (await searchParams).q;
  const initialQ = (Array.isArray(rawQ) ? rawQ[0] : rawQ ?? "").trim().slice(0, 100);
  const signedIn = isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Company verification</h1>
      {signedIn ? (
        <>
          <AdminTabs current="/admin/verification" />
          <p className="mt-3 text-sm text-slate-600">
            Check a company, write down how you checked it, and give it the Verified badge. The badge shows on its profile and in the company list. A company without the badge shows nothing about verification.
          </p>
          <CompanyVerification initialQuery={initialQ} />
        </>
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}
