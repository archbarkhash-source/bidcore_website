import type { Metadata } from "next";
import Link from "next/link";
import AdminShell from "@/components/marketplace/AdminShell";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/marketplace/auth";
import { duplicateGroups } from "@/lib/marketplace/dedupe";
import { safe } from "@/lib/marketplace/queries";

export const metadata: Metadata = { title: "Marketplace admin | Bidcore", robots: { index: false, follow: false } };

export default async function AdminHome({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [pendingCompanies, pendingListings, pendingClaims, openReports, held, unlisted, published, dupes, categories] = await safe(
    () => Promise.all([
      db.company.count({ where: { marketplaceStatus: "pending", active: true } }),
      db.marketplaceListing.count({ where: { status: "pending" } }),
      db.companyClaim.count({ where: { status: "pending" } }),
      db.marketplaceReport.count({ where: { status: "open" } }),
      db.marketplaceEnquiry.count({ where: { flagged: true, status: { not: "spam" } } }),
      db.company.count({ where: { marketplaceStatus: "unlisted", active: true } }),
      db.company.count({ where: { marketplaceStatus: "published", active: true } }),
      duplicateGroups().then((g) => g.length),
      db.marketplaceCategory.count(),
    ]),
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
  );
  const cards: [string, number, string][] = [
    ["Companies awaiting review", pendingCompanies, "companies?status=pending"],
    ["Listings awaiting review", pendingListings, "listings?status=pending"],
    ["Claims to review", pendingClaims, "claims"],
    ["Open reports", openReports, "reports"],
    ["Held enquiries", held, "enquiries"],
    ["Possible duplicate groups", dupes, "duplicates"],
    ["Companies not yet published", unlisted, "companies?status=unlisted"],
    ["Published companies", published, "companies?status=published"],
  ];
  return (
    <AdminShell active="" title="Overview" sp={sp}>
      {categories === 0 && (
        <p className="mb-5 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          No categories are in the database yet, so companies cannot assign a category to listings. <Link href="/admin/marketplace/categories" className="font-medium underline">Add the default categories</Link>.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, n, href]) => (
          <Link key={label} href={`/admin/marketplace/${href}`} className="rounded-lg border border-slate-200 bg-white p-5 hover:border-brand-accent/40">
            <p className="text-3xl font-bold text-slate-900">{n}</p>
            <p className="mt-1 text-sm text-slate-600">{label}</p>
          </Link>
        ))}
      </div>
    </AdminShell>
  );
}
