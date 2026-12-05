import type { Metadata } from "next";
import AdminShell, { dangerBtn, goodBtn } from "@/components/marketplace/AdminShell";
import { db } from "@/lib/db";
import { moderateEnquiry } from "@/lib/marketplace/admin-actions";
import { requireAdmin } from "@/lib/marketplace/auth";

export const metadata: Metadata = { title: "Held enquiries | Marketplace admin", robots: { index: false, follow: false } };

export default async function AdminEnquiries({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin("/admin/marketplace/enquiries");
  const sp = await searchParams;
  const rows = await db.marketplaceEnquiry.findMany({ where: { flagged: true, status: { not: "spam" } }, orderBy: { createdAt: "asc" }, take: 100, include: { company: { select: { name: true } }, listing: { select: { title: true } } } });

  return (
    <AdminShell active="enquiries" title="Held enquiries" sp={sp}>
      <p className="mb-4 text-sm text-slate-600">Enquiries that tripped the spam checks are held back: the supplier has not seen them and nobody was emailed. Release genuine ones; mark the rest as spam.</p>
      {rows.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">Nothing is being held.</p>}
      <div className="space-y-3">
        {rows.map((e) => (
          <form key={e.id} action={moderateEnquiry} className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
            <input type="hidden" name="id" value={e.id} />
            <p className="font-medium text-slate-900">{e.ref} → {e.company.name}{e.listing ? ` · ${e.listing.title}` : ""}</p>
            <p className="text-xs text-amber-700">Held: {e.flagReason}</p>
            <p className="mt-1 text-slate-700">{e.buyerName}{e.buyerCompany ? `, ${e.buyerCompany}` : ""} · {e.buyerEmail}{e.buyerPhone ? ` · ${e.buyerPhone}` : ""}</p>
            <p className="mt-1 whitespace-pre-line rounded-md bg-slate-50 p-3 text-slate-700">{e.message}</p>
            <div className="mt-3 flex gap-2">
              <button name="action" value="release" className={goodBtn}>Release to supplier</button>
              <button name="action" value="spam" className={dangerBtn}>Mark as spam</button>
            </div>
          </form>
        ))}
      </div>
    </AdminShell>
  );
}
