import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import AdminLogin from "@/components/admin/AdminLogin";
import AdminTabs from "@/components/admin/AdminTabs";
import { FACETS } from "@/lib/seo-facets";
import { loadSeo, unmappedTerms } from "@/lib/seo-directory";
import { MIN_INDEXED, duplicateMeta, sitemapPaths } from "@/lib/seo-directory-core";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "SEO pages", robots: { index: false, follow: false } };

const card = "rounded-lg border border-slate-200 bg-white p-4";
const th = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500";
const td = "px-3 py-2 text-sm text-slate-800";

// Owner-only. The search-engine pages of the directory (states, cities, trades and their combinations), counted from the directory itself.
export default async function AdminSeoPage() {
  if (!adminConfigured()) notFound();
  const signedIn = isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">SEO pages</h1>
      {signedIn ? (
        <>
          <AdminTabs current="/admin/seo" />
          <Report />
        </>
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}

async function Report() {
  const { index, pages } = await loadSeo();
  const unmapped = await unmappedTerms(40);
  const own = pages;
  const eligible = own.filter((p) => p.treatment === "index");
  const thin = own.filter((p) => p.treatment === "thin");
  const sitemap = sitemapPaths(pages);
  const dup = duplicateMeta(pages);
  const states = [...index.states.values()].sort((a, b) => b.counts.total - a.counts.total || a.name.localeCompare(b.name));
  const cities = states.flatMap((s) => [...s.cities.values()].map((c) => ({ c, s }))).sort((a, b) => b.c.counts.total - a.c.counts.total || a.c.name.localeCompare(b.c.name));
  const facets = FACETS.map((f) => {
    const n = index.national.byFacet.get(f.slug) ?? 0;
    const inStates = states.filter((s) => (s.counts.byFacet.get(f.slug) ?? 0) > 0).length;
    const inCities = cities.filter((x) => (x.c.counts.byFacet.get(f.slug) ?? 0) > 0).length;
    const idx = own.filter((p) => p.facet === f.slug && p.treatment === "index").length;
    return { f, n, inStates, inCities, idx };
  }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || a.f.title.localeCompare(b.f.title));
  const stat = (label: string, value: number | string, note?: string) => (
    <div className={card}>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
      {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
    </div>
  );
  return (
    <div className="mt-4 space-y-6">
      <p className="text-sm text-slate-600">
        The directory makes a page for every state, city and trade that has a listed company, and for their combinations (for example Civil Contractors in Chennai). A place or trade with no company has no page (404). With {MIN_INDEXED} or more
        companies a page is offered to search engines; with one or two it works for visitors but is kept out of search results. Each page is its own address, even when another page lists the same companies, because a place and a trade are different searches. The limit of {MIN_INDEXED} is Bidcore&apos;s own rule.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stat("Listed companies", index.national.total)}
        {stat("Pages offered to search engines", eligible.length, `${sitemap.length} in the sitemap`)}
        {stat("Pages with too few companies", thin.length, `1 or 2 companies: visitors only (noindex)`)}
        {stat("Pages in all", pages.length, "each is its own address, even where it lists the same companies as another")}
        {stat("States with companies", states.length, "of 28 states and 8 union territories")}
        {stat("Cities with companies", cities.length)}
        {stat("Trades with companies", facets.filter((x) => x.f.kind === "trade").length, `of ${FACETS.filter((f) => f.kind === "trade").length} defined`)}
        {stat("Duplicate titles or descriptions", dup.length)}
      </div>

      <section className={card}>
        <h2 className="text-lg font-semibold text-slate-900">Sitemap and Search Console</h2>
        <ul className="mt-2 space-y-1 text-sm text-slate-700">
          <li>
            Sitemap: <a className="font-medium underline underline-offset-2" href="/sitemap.xml" target="_blank" rel="noreferrer">/sitemap.xml</a>. It is made from the directory when a search engine asks (refreshed hourly) and lists {sitemap.length} directory pages from this
            report, each with its own address as the canonical one. A sitemap file is limited to 50,000 addresses; the company pages will need it split once the directory is that large.
          </li>
          <li>
            Search Console: <b>not connected</b>. Submitting the sitemap there is done by you in Google Search Console (Sitemaps, add <code>https://www.bidcore.in/sitemap.xml</code>). Impressions and clicks can be shown here only after Bidcore is given read access to the
            Search Console API; nothing is read from Google today.
          </li>
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold text-slate-900">State-wise coverage</h2>
        <div className="mt-2 overflow-x-auto">
          <table className="min-w-full">
            <thead><tr><th className={th}>State</th><th className={th}>Companies</th><th className={th}>Cities</th><th className={th}>Trades</th><th className={th}>Pages offered</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {states.map((s) => (
                <tr key={s.slug}>
                  <td className={td}><Link className="underline underline-offset-2" href={`/contractors/${s.slug}`}>{s.name}</Link></td>
                  <td className={td}>{s.counts.total}</td>
                  <td className={td}>{s.cities.size}</td>
                  <td className={td}>{[...s.counts.byFacet.keys()].filter((k) => FACETS.find((f) => f.slug === k)?.kind === "trade").length}</td>
                  <td className={td}>{eligible.filter((p) => p.stateSlug === s.slug).length}</td>
                </tr>
              ))}
              {states.length === 0 && <tr><td className={td} colSpan={5}>No company can be placed in a state yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold text-slate-900">City-wise coverage</h2>
        <div className="mt-2 overflow-x-auto">
          <table className="min-w-full">
            <thead><tr><th className={th}>City</th><th className={th}>State</th><th className={th}>Companies</th><th className={th}>Trades</th><th className={th}>Page</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {cities.slice(0, 60).map(({ c, s }) => {
                const own1 = own.find((p) => p.path === `/contractors/${s.slug}/${c.slug}`);
                return (
                  <tr key={`${s.slug}/${c.slug}`}>
                    <td className={td}><Link className="underline underline-offset-2" href={`/contractors/${s.slug}/${c.slug}`}>{c.name}</Link></td>
                    <td className={td}>{s.name}</td>
                    <td className={td}>{c.counts.total}</td>
                    <td className={td}>{[...c.counts.byFacet.keys()].filter((k) => FACETS.find((f) => f.slug === k)?.kind === "trade").length}</td>
                    <td className={td}>{own1 ? (own1.treatment === "index" ? "offered to search engines" : "too few companies") : "same as the state page"}</td>
                  </tr>
                );
              })}
              {cities.length === 0 && <tr><td className={td} colSpan={5}>No company can be placed in a city yet.</td></tr>}
            </tbody>
          </table>
        </div>
        {cities.length > 60 && <p className="mt-2 text-xs text-slate-500">The 60 cities with most companies of {cities.length}.</p>}
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold text-slate-900">Category-wise coverage</h2>
        <div className="mt-2 overflow-x-auto">
          <table className="min-w-full">
            <thead><tr><th className={th}>Trade or type</th><th className={th}>Companies</th><th className={th}>States</th><th className={th}>Cities</th><th className={th}>Pages offered</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {facets.map((x) => (
                <tr key={x.f.slug}>
                  <td className={td}>{x.f.title} <span className="text-xs text-slate-400">{x.f.kind === "type" ? "type" : x.f.category}</span></td>
                  <td className={td}>{x.n}</td>
                  <td className={td}>{x.inStates}</td>
                  <td className={td}>{x.inCities}</td>
                  <td className={td}>{x.idx}</td>
                </tr>
              ))}
              {facets.length === 0 && <tr><td className={td} colSpan={5}>No company is matched to a trade yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold text-slate-900">Pages with too few listings ({thin.length})</h2>
        <p className="text-sm text-slate-600">These work for visitors and are kept out of search results until a third company is listed. They switch on by themselves.</p>
        <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
          {thin.slice(0, 100).map((p) => (
            <li key={p.path}><Link className="underline underline-offset-2" href={p.path}>{p.path}</Link> <span className="text-slate-400">{p.n}</span></li>
          ))}
          {thin.length === 0 && <li className="text-slate-500">None.</li>}
        </ul>
        {thin.length > 100 && <p className="mt-2 text-xs text-slate-500">The first 100 of {thin.length}.</p>}
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold text-slate-900">Duplicate titles and descriptions ({dup.length})</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {dup.slice(0, 40).map((d, i) => (
            <li key={i}>
              <b>{d.field}</b>: {d.text}
              <br />
              <span className="text-slate-500">{d.paths.slice(0, 6).join(", ")}</span>
            </li>
          ))}
          {dup.length === 0 && <li className="text-slate-500">None. Every page that stands on its own has its own title and description.</li>}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold text-slate-900">Words on company profiles that belong to no trade page yet</h2>
        <p className="text-sm text-slate-600">The most used trades and keywords that no trade page picks up. Tell the developer which trade a word belongs to and it is added.</p>
        <p className="mt-2 text-sm text-slate-800">{unmapped.length ? unmapped.map((u) => `${u.term} (${u.n})`).join(" · ") : "Every word on a profile is matched."}</p>
      </section>
    </div>
  );
}
