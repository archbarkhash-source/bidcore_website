import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import AdminLogin from "@/components/admin/AdminLogin";
import TenderAdmin from "@/components/admin/TenderAdmin";
import AdminTabs from "@/components/admin/AdminTabs";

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
          <AdminTabs current="/admin/tenders" />
          <p className="mt-3 text-sm text-slate-600">
            Add a tender, edit any tender, withdraw one from the public pages, restore it or delete it completely. A tender published from the BidcoreAI software is replaced (or brought back, if deleted) by the software&apos;s version if it is published again from there. Sign out with the button at the top of the page.
          </p>
          <TenderAdmin />
        </>
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}
