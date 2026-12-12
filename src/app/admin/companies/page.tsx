import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import AdminLogin from "@/components/admin/AdminLogin";
import AdminTabs from "@/components/admin/AdminTabs";
import CompanyAdmin from "@/components/admin/CompanyAdmin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Company admin", robots: { index: false, follow: false } };

// Owner-only, with the same sign-in as the tender admin.
export default async function AdminCompaniesPage() {
  if (!adminConfigured()) notFound();
  const signedIn = isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Company admin</h1>
      {signedIn ? (
        <>
          <AdminTabs current="/admin/companies" />
          <p className="mt-3 text-sm text-slate-600">
            Add companies to the contractor directory and edit, hide or delete them. A company that a member added can only be changed by that member. A listed company&apos;s contact shows to everyone on private tenders whose organisation is exactly its name; use &quot;Remove from tenders&quot; for a company that should not.
          </p>
          <CompanyAdmin />
        </>
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}
