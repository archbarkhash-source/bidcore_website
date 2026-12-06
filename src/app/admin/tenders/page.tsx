import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import AdminLogin from "@/components/admin/AdminLogin";
import TenderAdmin from "@/components/admin/TenderAdmin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tender admin", robots: { index: false, follow: false } };

// Owner-only. Without the admin settings on the host there is no such page ("not found"); with them, the sign-in form until the admin has signed in.
export default async function AdminTendersPage() {
  if (!adminConfigured()) notFound();
  const signedIn = isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Tender admin</h1>
      {signedIn ? (
        <>
          <p className="mt-1 text-sm text-slate-600">
            Add a tender, edit or delete one you added here, or withdraw any tender from the public pages. A tender published from the BidcoreAI software can only be withdrawn or restored here.
          </p>
          <TenderAdmin />
        </>
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}
