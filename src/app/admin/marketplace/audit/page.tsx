import type { Metadata } from "next";
import AdminShell, { td, th } from "@/components/marketplace/AdminShell";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/marketplace/auth";

export const metadata: Metadata = { title: "Audit log | Marketplace admin", robots: { index: false, follow: false } };

export default async function AdminAudit({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin("/admin/marketplace/audit");
  const sp = await searchParams;
  const rows = await db.marketplaceAudit.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <AdminShell active="audit" title="Audit log" sp={sp}>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-100">
          <thead><tr><th className={th}>When</th><th className={th}>Who</th><th className={th}>Action</th><th className={th}>Item</th><th className={th}>Detail</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className={td}>{r.createdAt.toLocaleString("en-GB")}</td>
                <td className={td}>{r.actorEmail ?? "system"}</td>
                <td className={td}>{r.action}</td>
                <td className={td}>{r.entityType} <span className="text-xs text-slate-400">{r.entityId.slice(0, 10)}</span></td>
                <td className={`${td} max-w-xs break-words text-xs`}>{r.detail ? JSON.stringify(r.detail) : ""}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-sm text-slate-500">Nothing recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-500">Latest 200 entries.</p>
    </AdminShell>
  );
}
