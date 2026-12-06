import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { isAdminEmail } from "@/lib/admin-tenders-core";
import TenderAdmin from "@/components/admin/TenderAdmin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tender admin", robots: { index: false, follow: false } };

// Owner-only. A signed-in member whose e-mail is in ADMIN_EMAILS sees the tender list; everyone else (signed in or not) gets the ordinary "not found" page.
export default async function AdminTendersPage() {
  const user = await getCurrentUser();
  if (!user || !isAdminEmail(user.email, process.env.ADMIN_EMAILS)) notFound();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Tender admin</h1>
      <p className="mt-1 text-sm text-slate-600">
        Signed in as {user.email}. Add a tender, edit or delete one you added here, or withdraw any tender from the public pages. A tender published from the BidcoreAI software can only be
        withdrawn or restored here.
      </p>
      <TenderAdmin />
    </div>
  );
}
