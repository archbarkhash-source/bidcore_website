import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import TenderCard from "@/components/TenderCard";
import TenderFilters from "@/components/TenderFilters";
import { X } from "lucide-react";
import PathTrail from "@/components/PathTrail";
import { activeFilters, searchPath, tendersHref } from "@/lib/tender-search";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { getTenderFacets, getTenders } from "@/lib/site-tenders";
import { STATES } from "@/lib/data";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Open Construction Tenders for Contractors in India | Bidcore",
  description:
    "Construction tenders listed on Bidcore, including private requirements and government tenders. Search by state, city, category and keywords.",
  alternates: { canonical: "/tenders" },
};

const CATEGORIES = [
  "Civil",
  "Roads & Highways",
  "Bridges",
  "Buildings",
  "Electrical",
  "Mechanical",
  "Plumbing & Sanitary",
  "HVAC",
  "Fire Fighting",
  "Interiors",
  "Landscaping",
  "Water Supply",
  "Other",
];

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export default async function TendersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const admin = isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value); // the website admin sees links to add and manage tenders
  const f = {
    q: one(sp.q),
    keywords: one(sp.keywords),
    state: one(sp.state),
    city: one(sp.city),
    organization: one(sp.organization),
    type: one(sp.type),
    category: one(sp.category),
    value_min: one(sp.value_min),
    value_max: one(sp.value_max),
    closing_within_days: one(sp.closing_within_days),
    status: one(sp.status) ?? "open",
    sort: one(sp.sort),
    page: one(sp.page) ?? "1",
  };
  const [res, facets] = await Promise.all([getTenders({ ...f, page_size: "12" }), getTenderFacets(f.status)]);
  // The usual categories first, then any other category the published tenders use (typed in the admin or sent from the software).
  const categories = [...CATEGORIES, ...facets.categories.filter((c) => !CATEGORIES.some((x) => x.toLowerCase() === c.toLowerCase()))];
  const page = Number(f.page) || 1;
  const link = (p: number) => tendersHref(f, { page: String(p) });
  const tags = activeFilters(f);

  // shown in a right-hand column on wide screens, under the results on smaller ones
  const invite = (
    <div className="w-full max-w-xl rounded-lg border border-slate-200 bg-white p-5 text-center xl:text-left">
      <h2 className="text-lg font-semibold text-brand-navy">Get invited to bid</h2>
      <p className="mt-1 text-sm text-slate-500">Add your company to the Bidcore directory, free. Contractors using Tender Connect can then invite you to bid online.</p>
      <Link href="/add-company" className="mt-4 inline-block rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light">
        Add Your Company
      </Link>
    </div>
  );

  return (
    <div>
      <section className="bg-[#F6F7F9]">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:max-w-7xl">
          <PathTrail steps={searchPath(f)} className="mb-4" />
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">Tenders</p>
          <h1 className="mt-1 text-3xl font-bold text-brand-navy sm:text-4xl">Find Construction Tenders on Bidcore</h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            Private requirements and government tenders. Search by state, city, category and keywords.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-5 sm:px-6 lg:max-w-7xl">
        <TenderFilters
          key={tendersHref(f)}
          values={f}
          states={STATES.map((s) => s.name)}
          categories={categories}
          organizations={facets.organizations}
          cities={facets.cities}
          categoryCounts={facets.categoryCounts}
          stateCounts={facets.stateCounts}
          typeCounts={facets.typeCounts}
          aside={invite}
        >
          {admin && (
            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-white px-4 py-3 text-sm">
              <span className="font-semibold text-slate-700">Admin</span>
              <Link href="/admin/tenders#add" className="rounded-full bg-slate-900 px-4 py-1.5 font-semibold text-white hover:bg-slate-700">
                Add a tender
              </Link>
              <Link href="/admin/tenders" className="text-slate-600 hover:text-slate-900 hover:underline">
                Manage tenders
              </Link>
            </div>
          )}
          {tags.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {tags.map((x) => (
                <Link key={x.key} href={x.href} aria-label={`Remove filter ${x.label}`} className="inline-flex items-center gap-1.5 rounded-full bg-brand-accent/10 px-3 py-1 text-sm font-medium text-brand-accent hover:bg-brand-accent/20">
                  {x.label} <X className="h-3.5 w-3.5" />
                </Link>
              ))}
              <Link href="/tenders" className="text-sm text-slate-500 underline hover:text-brand-accent">
                Clear all
              </Link>
            </div>
          )}
          {!res.ok ? (
            <p className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
              Tenders are temporarily unavailable. Please try again in a few minutes.
            </p>
          ) : res.data.items.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
              <p className="font-medium text-slate-800">No tenders match these filters.</p>
              <p className="mt-1 text-sm text-slate-500">Try a different search, or reset the filters.</p>
            </div>
          ) : (
            <>
              <p className="mb-4 text-sm text-slate-500">
                {res.data.total} tender{res.data.total === 1 ? "" : "s"} · page {res.data.page} of {res.data.pages}
                
              </p>
              <div className="grid grid-cols-1 gap-4">
                {res.data.items.map((t) => (
                  <TenderCard key={t.id} tender={t} />
                ))}
              </div>
              {res.data.pages > 1 && (
                <nav className="mt-8 flex items-center justify-center gap-3 text-sm" aria-label="Pagination">
                  {page > 1 && (
                    <Link href={link(page - 1)} className="rounded-md border border-slate-300 px-4 py-2 hover:border-slate-400">
                      Previous
                    </Link>
                  )}
                  {page < res.data.pages && (
                    <Link href={link(page + 1)} className="rounded-md border border-slate-300 px-4 py-2 hover:border-slate-400">
                      Next
                    </Link>
                  )}
                </nav>
              )}
            </>
          )}

          <div className="mt-10 flex justify-center xl:hidden">{invite}</div>
        </TenderFilters>
      </section>
    </div>
  );
}
