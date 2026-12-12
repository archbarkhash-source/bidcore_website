import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import JsonLd, { breadcrumbLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/bidcore-api";
import { awardFacets, listAwards } from "@/lib/awards";
import { OUTCOME_LABEL, againstEstimate, awardValueText } from "@/lib/awards-core";

export const metadata: Metadata = {
  title: "Tender Award Results in India: Winners, Bids and Contract Values | Bidcore",
  description: "Who won public and private tenders, the contract value and the bids received. Search tender award results by state, category, department and company on Bidcore.",
  alternates: { canonical: "/award-results" },
};

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
const day = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-navy";

export default async function AwardResultsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const f = { q: one(sp.q), type: one(sp.type), state: one(sp.state), category: one(sp.category), page: Number(one(sp.page)) || 1 };
  const admin = isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
  const [res, facets] = await Promise.all([listAwards(f), awardFacets()]);
  const link = (p: number) => {
    const qs = new URLSearchParams(Object.entries({ q: f.q, type: f.type, state: f.state, category: f.category, page: String(p) }).filter((e): e is [string, string] => Boolean(e[1])));
    return `/award-results?${qs}`;
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:max-w-6xl">
      <JsonLd
        data={breadcrumbLd(SITE_URL, [
          { name: "Home", path: "/" },
          { name: "Tender Award Results", path: "/award-results" },
        ])}
      />
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">Tenders</p>
      <h1 className="mt-1 text-3xl font-bold text-brand-navy sm:text-4xl">Tender Award Results</h1>
      <p className="mt-2 max-w-3xl text-slate-600">
        Who won public and private tenders, for how much, and the bids received. See what work is being awarded, at what value, and which companies are winning it.
      </p>

      {admin && (
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-white px-4 py-3 text-sm">
          <span className="font-semibold text-slate-700">Admin</span>
          <Link href="/admin/awards#add" className="rounded-full bg-slate-900 px-4 py-1.5 font-semibold text-white hover:bg-slate-700">
            Publish a result
          </Link>
          <Link href="/admin/awards" className="text-slate-600 hover:text-slate-900 hover:underline">
            Manage results
          </Link>
        </div>
      )}

      <form method="get" action="/award-results" className="mt-6 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_11rem_11rem_11rem_auto] lg:items-end">
        <label className="text-sm font-medium text-slate-700 sm:col-span-2 lg:col-span-1">
          Search work, department or company
          <input name="q" defaultValue={f.q} className={input} placeholder="Footpath, PWD, company name..." />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Tender type
          <select name="type" defaultValue={f.type ?? ""} className={input}>
            <option value="">All</option>
            <option value="government">Government / public</option>
            <option value="private">Private</option>
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          State
          <select name="state" defaultValue={f.state ?? ""} className={input}>
            <option value="">All states</option>
            {facets.states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Category
          <select name="category" defaultValue={f.category ?? ""} className={input}>
            <option value="">All categories</option>
            {facets.categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button className="rounded-md bg-brand-navy px-5 py-2 text-sm font-semibold text-white hover:opacity-90">Search</button>
      </form>

      {!res.ok ? (
        <p className="mt-6 rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">Tender award results are temporarily unavailable. Please try again in a few minutes.</p>
      ) : res.items.length === 0 ? (
        <div className="mt-6 rounded-lg border border-slate-200 bg-white p-8 text-center">
          <p className="font-medium text-slate-800">{f.q || f.type || f.state || f.category ? "No results match." : "No tender award results have been published yet."}</p>
          <p className="mt-1 text-sm text-slate-500">
            Meanwhile,{" "}
            <Link href="/tenders" className="font-semibold text-brand-accent hover:underline">
              browse the open tenders
            </Link>
            .
          </p>
        </div>
      ) : (
        <>
          <p className="mt-6 text-sm text-slate-500">
            {res.total} {res.total === 1 ? "result" : "results"} · page {res.page} of {res.pages}
          </p>
          <ul className="mt-3 space-y-3">
            {res.items.map((a) => {
              const against = againstEstimate(a.estimated_value, a.award_value);
              return (
                <li key={a.id} className="relative rounded-lg border border-slate-200 bg-white p-4 transition hover:border-brand-accent/40 hover:shadow-sm sm:p-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">{a.tender_type === "private" ? "Private" : "Government"}</span>
                    <span className={`rounded-full px-2 py-0.5 font-medium ${a.outcome === "cancelled" ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>{OUTCOME_LABEL[a.outcome]}</span>
                    {a.category && <span className="text-slate-500">{a.category}</span>}
                  </div>
                  <h2 className="mt-2 text-lg font-semibold text-brand-navy">
                    <Link href={`/award-results/${a.slug}`} className="after:absolute after:inset-0 hover:underline">
                      {a.title}
                    </Link>
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {a.authority}
                    {a.state ? ` · ${[a.city, a.state].filter(Boolean).join(", ")}` : ""}
                    {a.award_date ? ` · ${day(a.award_date)}` : ""}
                  </p>
                  {a.outcome !== "cancelled" && (
                    <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                      <div>
                        <dt className="text-xs text-slate-500">Winner</dt>
                        <dd className="font-medium text-slate-900">{a.awarded_to}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Contract value</dt>
                        <dd className="font-medium text-slate-900">
                          {awardValueText(a.award_value)}
                          {against && <span className="ml-1 text-xs font-normal text-slate-500">({against})</span>}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Bids received</dt>
                        <dd className="font-medium text-slate-900">{a.bids.length || a.bidders || "Not stated"}</dd>
                      </div>
                    </dl>
                  )}
                </li>
              );
            })}
          </ul>
          {res.pages > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-3 text-sm" aria-label="Pagination">
              {res.page > 1 && (
                <Link href={link(res.page - 1)} className="rounded-md border border-slate-300 px-4 py-2 hover:border-slate-400">
                  Previous
                </Link>
              )}
              {res.page < res.pages && (
                <Link href={link(res.page + 1)} className="rounded-md border border-slate-300 px-4 py-2 hover:border-slate-400">
                  Next
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
