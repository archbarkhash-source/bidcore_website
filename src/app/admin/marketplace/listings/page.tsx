import type { Metadata } from "next";
import Link from "next/link";
import AdminShell, { dangerBtn, goodBtn, smallBtn } from "@/components/marketplace/AdminShell";
import { inputClass, one } from "@/components/marketplace/ui";
import { db } from "@/lib/db";
import { moderateListing } from "@/lib/marketplace/admin-actions";
import { requireAdmin } from "@/lib/marketplace/auth";
import { LISTING_STATUS_LABEL, MP } from "@/lib/marketplace/constants";

export const metadata: Metadata = { title: "Listings | Marketplace admin", robots: { index: false, follow: false } };

type SP = Record<string, string | string[] | undefined>;

export default async function AdminListings({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("/admin/marketplace/listings");
  const sp = await searchParams;
  const status = one(sp.status) || "pending";
  const rows = await db.marketplaceListing.findMany({
    where: status === "all" ? {} : { status },
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { company: { select: { name: true, marketplaceStatus: true } }, category: { select: { name: true } } },
  });
  const ret = `/admin/marketplace/listings?status=${status}`;

  return (
    <AdminShell active="listings" title="Listings" sp={sp}>
      <form method="get" className="flex gap-2 text-sm">
        <select name="status" defaultValue={status} className={`${inputClass} w-44`} aria-label="Status">
          <option value="all">All</option>
          {Object.entries(LISTING_STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button className="rounded-md bg-brand-navy px-4 py-2 font-semibold text-white">Filter</button>
      </form>
      <div className="mt-4 space-y-3">
        {rows.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">Nothing here.</p>}
        {rows.map((l) => (
          <form key={l.id} action={moderateListing} className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
            <input type="hidden" name="id" value={l.id} />
            <input type="hidden" name="return" value={ret} />
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium text-slate-900">{l.title} <span className="text-xs font-normal text-slate-500">· {l.kind} · {LISTING_STATUS_LABEL[l.status] ?? l.status}</span></p>
                <p className="text-xs text-slate-500">{l.company.name} ({l.company.marketplaceStatus}) · {l.category?.name ?? "no category"}</p>
                {(l.shortDescription || l.description) && <p className="mt-1 line-clamp-2 text-slate-600">{l.shortDescription ?? l.description}</p>}
                {l.brochureUrl && <a href={l.brochureUrl} target="_blank" rel="noopener noreferrer" className="mr-3 text-xs text-brand-accent hover:underline">review brochure</a>}
                {l.images.length > 0 && (
                  <span className="mt-1 flex gap-1.5">
                    {l.images.slice(0, 4).map((src) => (
                      // eslint-disable-next-line @next/next/no-img-element -- seller-supplied image for moderation
                      <img key={src} src={src} alt="" className="h-12 w-12 rounded border border-slate-200 bg-white object-contain" />
                    ))}
                  </span>
                )}
                {l.status === "published" && <Link href={`${MP}/${l.kind === "product" ? "products" : "services"}/${l.slug}`} className="text-xs text-brand-accent hover:underline">public page</Link>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input name="note" placeholder="Reason (needed to reject)" className={`${inputClass} w-52`} aria-label="Reason" />
                {l.status !== "published" && <button name="action" value="approve" className={goodBtn}>Approve</button>}
                {l.status !== "rejected" && <button name="action" value="reject" className={dangerBtn}>Reject</button>}
                {l.status === "published" && <button name="action" value="unpublish" className={smallBtn}>Unpublish</button>}
              </div>
            </div>
          </form>
        ))}
      </div>
      <p className="mt-4 text-xs text-slate-500">Approving sets a 12-month expiry; the supplier can renew. A listing is only visible while its company is also published.</p>
    </AdminShell>
  );
}
