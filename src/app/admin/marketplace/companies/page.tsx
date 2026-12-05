import type { Metadata } from "next";
import Link from "next/link";
import AdminShell, { goodBtn, smallBtn, td, th } from "@/components/marketplace/AdminShell";
import { inputClass, one } from "@/components/marketplace/ui";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { bulkCompanies, moderateRow } from "@/lib/marketplace/admin-actions";
import { requireAdmin } from "@/lib/marketplace/auth";
import { COMPANY_STATUS_LABEL, MP } from "@/lib/marketplace/constants";

export const metadata: Metadata = { title: "Companies | Marketplace admin", robots: { index: false, follow: false } };

type SP = Record<string, string | string[] | undefined>;
const PAGE = 50;

export default async function AdminCompanies({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("/admin/marketplace/companies");
  const sp = await searchParams;
  const status = one(sp.status);
  const source = one(sp.source);
  const q = one(sp.q);
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const where: Prisma.CompanyWhereInput = {
    ...(status === "inactive" ? { active: false } : { active: true }),
    ...(status && status !== "inactive" ? { marketplaceStatus: status } : {}),
    ...(source ? { sourceType: source } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { cin: { contains: q.toUpperCase() } }, { domain: { contains: q.toLowerCase() } }] } : {}),
  };
  const [rows, total] = await Promise.all([
    db.company.findMany({ where, orderBy: { name: "asc" }, skip: (page - 1) * PAGE, take: PAGE, include: { state: { select: { name: true } }, _count: { select: { listings: true } } } }),
    db.company.count({ where }),
  ]);
  const here = `/admin/marketplace/companies?${new URLSearchParams({ ...(status ? { status } : {}), ...(source ? { source } : {}), ...(q ? { q } : {}), ...(page > 1 ? { page: String(page) } : {}) })}`;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (p: number) => `/admin/marketplace/companies?${new URLSearchParams({ ...(status ? { status } : {}), ...(source ? { source } : {}), ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <AdminShell active="companies" title="Companies" sp={sp}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <form method="get" className="flex flex-wrap items-end gap-2 text-sm">
          <input name="q" defaultValue={q} placeholder="Name, CIN or domain" className={`${inputClass} w-56`} aria-label="Search" />
          <select name="status" defaultValue={status} className={`${inputClass} w-40`} aria-label="Status">
            <option value="">Any status</option>
            {Object.entries(COMPANY_STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            <option value="inactive">Inactive / merged</option>
          </select>
          <select name="source" defaultValue={source} className={`${inputClass} w-40`} aria-label="Source">
            <option value="">Any source</option>
            <option value="registry">Registry</option>
            <option value="imported">Imported</option>
            <option value="member">Member-submitted</option>
            <option value="admin">Added by admin</option>
          </select>
          <button className="rounded-md bg-brand-navy px-4 py-2 font-semibold text-white">Filter</button>
        </form>
        <Link href="/admin/marketplace/companies/new" className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium hover:border-slate-500">+ New company</Link>
      </div>
      <p className="mt-3 text-sm text-slate-500">{total} compan{total === 1 ? "y" : "ies"}</p>

      <form action={bulkCompanies} className="mt-2">
        <input type="hidden" name="return" value={here} />
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-100">
            <thead><tr><th className={th}></th><th className={th}>Company</th><th className={th}>Source</th><th className={th}>Status</th><th className={th}>Trust</th><th className={th}>Listings</th><th className={th}>Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((c) => (
                <tr key={c.id}>
                  <td className={td}><input type="checkbox" name="ids" value={c.id} aria-label={`Select ${c.name}`} /></td>
                  <td className={td}>
                    <Link href={`/admin/marketplace/companies/${c.id}`} className="font-medium text-brand-navy hover:text-brand-accent">{c.name}</Link>
                    <p className="text-xs text-slate-500">{c.type} · {[c.cityName, c.state.name].filter(Boolean).join(", ")}</p>
                    {c.marketplaceSlug && c.marketplaceStatus === "published" && <Link href={`${MP}/companies/${c.marketplaceSlug}`} className="text-xs text-brand-accent hover:underline">public page</Link>}
                  </td>
                  <td className={td}>{c.sourceType}</td>
                  <td className={td}>{COMPANY_STATUS_LABEL[c.marketplaceStatus] ?? c.marketplaceStatus}{!c.active && <span className="ml-1 text-xs text-red-600">(inactive)</span>}</td>
                  <td className={td}>
                    {c.claimed ? "Claimed" : "Unclaimed"}<br />{c.verificationStatus === "verified" ? "Verified" : "Not verified"}{c.featured && <><br />Featured</>}
                  </td>
                  <td className={td}>{c._count.listings}</td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-1.5">
                      {c.marketplaceStatus !== "published" && <button formAction={moderateRow} name="row" value={`publish:${c.id}`} className={goodBtn}>Publish</button>}
                      {c.marketplaceStatus === "published" && <button formAction={moderateRow} name="row" value={`unpublish:${c.id}`} className={smallBtn}>Unpublish</button>}
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-sm text-slate-500">No companies match.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-500">With selected:</span>
          <select name="action" className={`${inputClass} w-36`} defaultValue="publish" aria-label="Bulk action">
            <option value="publish">Publish</option>
            <option value="unpublish">Unpublish</option>
            <option value="reject">Reject (note required)</option>
          </select>
          <input name="note" placeholder="Note (for rejections)" className={`${inputClass} w-64`} />
          <button className={smallBtn}>Apply to selected</button>
        </div>
        <p className="mt-2 text-xs text-slate-500">Imported and registry records stay unpublished until you publish them here. Publishing does not mark a company claimed or verified.</p>
      </form>
      {pages > 1 && (
        <nav className="mt-6 flex items-center justify-center gap-3 text-sm" aria-label="Pagination">
          {page > 1 && <Link href={qs(page - 1)} className="rounded-md border border-slate-300 px-4 py-2">Previous</Link>}
          <span className="text-slate-500">Page {page} of {pages}</span>
          {page < pages && <Link href={qs(page + 1)} className="rounded-md border border-slate-300 px-4 py-2">Next</Link>}
        </nav>
      )}
    </AdminShell>
  );
}
