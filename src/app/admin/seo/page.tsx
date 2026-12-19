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
import { sitemapStats } from "@/lib/sitemap-entries";
import { searchConsoleState } from "@/lib/search-console";
import type { Row, Totals } from "@/lib/search-console-core";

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
  const [whole, gsc] = await Promise.all([sitemapStats().catch(() => null), searchConsoleState()]);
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
        <h2 className="text-lg font-semibold text-slate-900">Sitemap</h2>
        <ul className="mt-2 space-y-1 text-sm text-slate-700">
          <li>
            <a className="font-medium underline underline-offset-2" href="/sitemap.xml" target="_blank" rel="noreferrer">/sitemap.xml</a>
            {whole ? <> lists {whole.urls.toLocaleString("en-IN")} addresses in {whole.files} {whole.files === 1 ? "file" : "files"}, {sitemap.length} of them directory pages from this report.</> : <> lists {sitemap.length} directory pages from this report.</>}
          </li>
          <li>
            It is made from the directory itself and refreshed hourly: a place or trade that gets its third listed company is added by itself, with no page to make. A file holds at most {whole ? whole.perFile.toLocaleString("en-IN") : "40,000"} addresses (the search
            engines&apos; limit is 50,000); past that <code>/sitemap.xml</code> becomes an index of <code>/sitemaps/1.xml</code>, <code>/sitemaps/2.xml</code> and so on, without any change to what is submitted.
          </li>
          <li>To submit it: Google Search Console, Sitemaps, add <code>sitemap.xml</code> (see docs/search-console-setup.md).</li>
        </ul>
      </section>

      <SearchConsole state={gsc} />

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

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const n0 = (x: number) => Math.round(x).toLocaleString("en-IN");
const tiles = (t: Totals) => (
  <div className="grid gap-3 sm:grid-cols-4">
    {([["Clicks", n0(t.clicks)], ["Impressions", n0(t.impressions)], ["Click rate", pct(t.ctr)], ["Average position", t.position ? t.position.toFixed(1) : "-"]] as const).map(([l, v]) => (
      <div key={l} className="rounded-md border border-slate-200 p-3"><p className="text-xs font-medium text-slate-500">{l}</p><p className="mt-1 text-xl font-semibold text-slate-900">{v}</p></div>
    ))}
  </div>
);
const rowsTable = (title: string, rows: Row[], strip?: string) => (
  <div className="mt-4 overflow-x-auto">
    <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
    {rows.length === 0 ? <p className="mt-1 text-sm text-slate-500">Nothing yet.</p> : (
      <table className="mt-1 min-w-full">
        <thead><tr><th className={th}>{title.includes("queries") ? "Search" : "Page"}</th><th className={th}>Clicks</th><th className={th}>Impressions</th><th className={th}>Position</th></tr></thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => <tr key={r.name}><td className={`${td} break-all`}>{strip ? r.name.replace(strip, "") || "/" : r.name}</td><td className={td}>{n0(r.clicks)}</td><td className={td}>{n0(r.impressions)}</td><td className={td}>{r.position.toFixed(1)}</td></tr>)}
        </tbody>
      </table>
    )}
  </div>
);

function SearchConsole({ state }: { state: Awaited<ReturnType<typeof searchConsoleState>> }) {
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold text-slate-900">Search Console</h2>
      {state.status === "off" && (
        <p className="mt-2 text-sm text-slate-700">
          <b>Not connected.</b> Clicks and impressions appear here once a free Google service account has read access to the Search Console property (setup in docs/search-console-setup.md: two settings, <code>GSC_SERVICE_ACCOUNT</code> and <code>GSC_SITE_URL</code>). Nothing is read from Google until then.
        </p>
      )}
      {state.status === "error" && <p className="mt-2 text-sm text-red-700">Connected, but Search Console could not be read: {state.message}</p>}
      {state.status === "ok" && (
        <>
          <p className="mt-1 text-xs text-slate-500">{state.data.site}, {state.data.from} to {state.data.to} (Google&apos;s figures run about two days behind). Refreshed hourly.</p>
          <h3 className="mt-3 text-sm font-semibold text-slate-900">Directory pages (/contractors/...)</h3>
          <div className="mt-1">{tiles(state.data.directory)}</div>
          <h3 className="mt-4 text-sm font-semibold text-slate-900">Whole site</h3>
          <div className="mt-1">{tiles(state.data.all)}</div>
          {rowsTable("Best directory pages", state.data.pages, state.data.site.startsWith("http") ? state.data.site.replace(/\/$/, "") : undefined)}
          {rowsTable("Best search queries", state.data.queries)}
        </>
      )}
    </section>
  );
}
