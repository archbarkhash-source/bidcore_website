import type { Metadata } from "next";
import AdminShell, { td, th } from "@/components/marketplace/AdminShell";
import ImportTool from "@/components/marketplace/ImportTool";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/marketplace/auth";

export const metadata: Metadata = { title: "Import | Marketplace admin", robots: { index: false, follow: false } };

export default async function AdminImport({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin("/admin/marketplace/import");
  const sp = await searchParams;
  const batches = await db.importBatch.findMany({ orderBy: { createdAt: "desc" }, take: 10 }).catch(() => []);
  return (
    <AdminShell active="import" title="Bulk import companies" sp={sp}>
      <p className="mb-4 max-w-3xl text-sm text-slate-600">
        Import company records from files you are entitled to use. Rows are validated, checked against existing companies (CIN, GSTIN, website domain, and name within a state) and against each other. Valid rows are created <strong>unlisted, unclaimed and unverified</strong> with your source attribution; publish them from the Companies screen when ready.
        Do not import scraped data without checking the source&apos;s terms and data-protection obligations.
      </p>
      <ImportTool />
      {batches.length > 0 && (
        <section className="mt-8">
          <h2 className="font-semibold text-slate-900">Recent imports</h2>
          <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-100">
              <thead><tr><th className={th}>When</th><th className={th}>By</th><th className={th}>File</th><th className={th}>Source</th><th className={th}>Created / total</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {batches.map((b) => <tr key={b.id}><td className={td}>{b.createdAt.toLocaleString("en-GB")}</td><td className={td}>{b.actorEmail}</td><td className={td}>{b.filename}</td><td className={td}>{b.sourceNote}</td><td className={td}>{b.created} / {b.total}</td></tr>)}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </AdminShell>
  );
}
