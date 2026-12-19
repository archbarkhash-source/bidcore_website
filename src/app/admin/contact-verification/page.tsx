import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import AdminLogin from "@/components/admin/AdminLogin";
import AdminTabs from "@/components/admin/AdminTabs";
import ContactVerificationAdmin from "@/components/admin/ContactVerificationAdmin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Contact verification", robots: { index: false, follow: false } };

// Owner-only, with the same sign-in as the other admin screens.
export default async function AdminContactVerificationPage() {
  if (!adminConfigured()) notFound();
  const signedIn = isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Contact verification</h1>
      {signedIn ? (
        <>
          <AdminTabs current="/admin/contact-verification" />
          <p className="mt-3 text-sm text-slate-600">
            Usage of the free verification checks, and the mobile numbers waiting for a check by phone. This is about the contact persons of a company. The Verified badge (the check of the company itself) is under Company verification.
          </p>
          <ContactVerificationAdmin />
        </>
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}
