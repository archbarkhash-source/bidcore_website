import type { Metadata } from "next";
import AdminShell, { dangerBtn, goodBtn } from "@/components/marketplace/AdminShell";
import { inputClass } from "@/components/marketplace/ui";
import { db } from "@/lib/db";
import { reviewClaim } from "@/lib/marketplace/admin-actions";
import { requireAdmin } from "@/lib/marketplace/auth";

export const metadata: Metadata = { title: "Claims | Marketplace admin", robots: { index: false, follow: false } };

export default async function AdminClaims({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin("/admin/marketplace/claims");
  const sp = await searchParams;
  const claims = await db.companyClaim.findMany({ where: { status: "pending" }, orderBy: { createdAt: "asc" }, take: 100, include: { company: { select: { id: true, name: true, website: true, email: true, claimedById: true } } } });
  const users = await db.user.findMany({ where: { id: { in: claims.map((c) => c.userId) } }, select: { id: true, name: true, email: true, companyName: true, phone: true } });

  return (
    <AdminShell active="claims" title="Claim requests" sp={sp}>
      {claims.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No claims waiting.</p>}
      <div className="space-y-3">
        {claims.map((c) => {
          const u = users.find((x) => x.id === c.userId);
          return (
            <form key={c.id} action={reviewClaim} className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
              <input type="hidden" name="id" value={c.id} />
              <p className="font-medium text-slate-900">{c.company.name}</p>
              <p className="text-xs text-slate-500">Company website: {c.company.website ?? "—"} · email on file: {c.company.email ?? "—"}</p>
              <p className="mt-2 text-slate-700">Requested by <strong>{u?.name}</strong> ({u?.email}, {u?.phone}), who signed up for “{u?.companyName}” as {c.roleAtCompany ?? "—"}</p>
              <p className="mt-1 whitespace-pre-line rounded-md bg-slate-50 p-3 text-slate-700">{c.evidence}</p>
              {c.company.claimedById && <label className="mt-2 flex items-center gap-2 text-xs text-amber-700"><input type="checkbox" name="override" value="1" /> Replace the current manager of this company</label>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input name="note" placeholder="Note (required to reject)" className={`${inputClass} w-64`} aria-label="Note" />
                <button name="action" value="approve" className={goodBtn}>Approve</button>
                <button name="action" value="reject" className={dangerBtn}>Reject</button>
              </div>
            </form>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-slate-500">Approving a claim marks the company as claimed by that member. It does not mark it verified. Do that separately on the company page.</p>
    </AdminShell>
  );
}
