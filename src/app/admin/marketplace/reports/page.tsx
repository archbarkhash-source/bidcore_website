import type { Metadata } from "next";
import Link from "next/link";
import AdminShell, { goodBtn, smallBtn } from "@/components/marketplace/AdminShell";
import { inputClass } from "@/components/marketplace/ui";
import { db } from "@/lib/db";
import { resolveReport } from "@/lib/marketplace/admin-actions";
import { requireAdmin } from "@/lib/marketplace/auth";
import { REPORT_REASONS } from "@/lib/marketplace/constants";

export const metadata: Metadata = { title: "Reports | Marketplace admin", robots: { index: false, follow: false } };

export default async function AdminReports({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin("/admin/marketplace/reports");
  const sp = await searchParams;
  const reports = await db.marketplaceReport.findMany({ where: { status: "open" }, orderBy: { createdAt: "asc" }, take: 100 });
  const companies = await db.company.findMany({ where: { id: { in: reports.filter((r) => r.targetType === "company").map((r) => r.targetId) } }, select: { id: true, name: true } });
  const listings = await db.marketplaceListing.findMany({ where: { id: { in: reports.filter((r) => r.targetType === "listing").map((r) => r.targetId) } }, select: { id: true, title: true, companyId: true } });

  return (
    <AdminShell active="reports" title="Reports, corrections and removal requests" sp={sp}>
      {reports.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No open reports.</p>}
      <div className="space-y-3">
        {reports.map((r) => {
          const company = companies.find((c) => c.id === r.targetId);
          const listing = listings.find((l) => l.id === r.targetId);
          const target = r.targetType === "company" ? company : listing;
          const href = r.targetType === "company" ? `/admin/marketplace/companies/${r.targetId}` : `/admin/marketplace/listings?status=all`;
          return (
            <form key={r.id} action={resolveReport} className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
              <input type="hidden" name="id" value={r.id} />
              <p className="font-medium text-slate-900">
                {REPORT_REASONS.find((x) => x.value === r.reason)?.label ?? r.reason}, {r.targetType}{" "}
                <Link href={href} className="text-brand-accent hover:underline">{target ? ("name" in target ? target.name : target.title) : "(deleted)"}</Link>
              </p>
              <p className="mt-1 whitespace-pre-line text-slate-700">{r.detail}</p>
              <p className="mt-1 text-xs text-slate-500">{r.createdAt.toLocaleString("en-GB")} · {r.reporterEmail ?? "no email given"}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input name="note" placeholder="Resolution note" className={`${inputClass} w-64`} aria-label="Resolution note" />
                <button name="action" value="resolved" className={goodBtn}>Resolved</button>
                <button name="action" value="dismissed" className={smallBtn}>Dismiss</button>
              </div>
            </form>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-slate-500">To act on the item (edit, unpublish, suspend), open it with the link, then mark the report resolved.</p>
    </AdminShell>
  );
}
