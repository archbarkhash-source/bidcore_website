import type { Metadata } from "next";
import Link from "next/link";
import AdminShell, { dangerBtn } from "@/components/marketplace/AdminShell";
import { db } from "@/lib/db";
import { mergeCompanies } from "@/lib/marketplace/admin-actions";
import { requireAdmin } from "@/lib/marketplace/auth";
import { duplicateGroups } from "@/lib/marketplace/dedupe";

export const metadata: Metadata = { title: "Duplicates | Marketplace admin", robots: { index: false, follow: false } };

export default async function AdminDuplicates({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin("/admin/marketplace/duplicates");
  const sp = await searchParams;
  const groups = await duplicateGroups();
  void db;

  return (
    <AdminShell active="duplicates" title="Possible duplicate companies" sp={sp}>
      <p className="mb-4 text-sm text-slate-600">Groups of active companies that share a CIN, GSTIN, website domain, or the same normalised name in the same state. Merging moves listings, enquiries and claims to the record you keep, fills its empty fields from the other, and deactivates (never deletes) the other record. Every merge is written to the audit log.</p>
      {groups.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No duplicates found.</p>}
      <div className="space-y-4">
        {groups.map((g) => (
          <section key={g.key} className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Matched on {g.reason}</p>
            <ul className="mt-2 divide-y divide-slate-100">
              {g.companies.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                  <div>
                    <Link href={`/admin/marketplace/companies/${c.id}`} className="font-medium text-brand-navy hover:text-brand-accent">{c.name}</Link>
                    <p className="text-xs text-slate-500">{[c.cityName, c.state].filter(Boolean).join(", ")} · {c.sourceType} · {c.claimed ? "claimed" : "unclaimed"} · {c.marketplaceStatus} · {c.listings} listings</p>
                  </div>
                  <form action={mergeCompanies} className="flex items-center gap-2">
                    <input type="hidden" name="keepId" value={c.id} />
                    <select name="fromId" className="rounded-md border border-slate-300 px-2 py-1 text-xs" aria-label={`Merge into ${c.name}`} defaultValue="">
                      <option value="" disabled>Merge another into this…</option>
                      {g.companies.filter((o) => o.id !== c.id).map((o) => <option key={o.id} value={o.id}>{o.name} ({o.cityName ?? o.state})</option>)}
                    </select>
                    <button className={dangerBtn}>Keep this, merge</button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </AdminShell>
  );
}
