import Link from "next/link";
import { cookies } from "next/headers";
import { MapPin, Search } from "lucide-react";
import ContractorCards from "@/components/ContractorCards";
import DirectoryBrowse from "@/components/DirectoryBrowse";
import FilterSection from "@/components/FilterSection";
import LocationBand from "@/components/LocationBand";
import TickList from "@/components/TickList";
import UseMyLocation from "@/components/UseMyLocation";
import { DIRECTORY_TYPES, typeLabel } from "@/lib/directory-core";
import { db } from "@/lib/db";
import { directoryCities, directoryTrades, listDirectory } from "@/lib/directory";
import { RADIUS_CHOICES, cleanRadius, pincodeSearch, searchCentre } from "@/lib/pincode-core";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { SPECIALTIES, STATES } from "@/lib/data";

// The Bidcore company directory as a list: /contractors and the category pages (/contractors/epc-contractors, /contractors/mumbai ...). The Bidcore directory is built
// city by city (Mumbai first, then Delhi); the type names are the ones the directory stores. A visitor's cards carry the contact MASKED and blurred; a signed-in
// member's carry the real values, so the pages using this list must be rendered for each request (never cached). Read straight from this site's database.
// The layout is a location band on top, the filters in a left column (company type, trades / specialization, state, keywords) and the companies as rows.
const COMPANY_TYPES = DIRECTORY_TYPES;

export type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
const many = (v: string | string[] | undefined): string[] => (Array.isArray(v) ? v : v ? [v] : []).map((x) => x.trim()).filter(Boolean).slice(0, 15);

export default async function ContractorsList({
  sp,
  basePath = "/contractors",
  preset = {},
  heading = "Contractors & Professionals",
  intro = "Contractors, consultants and PMC, architects, developers and suppliers. Signed-in members can see contact details.",
}: {
  sp: SP;
  basePath?: string;
  preset?: { type?: string; city?: string };
  heading?: string;
  intro?: string;
}) {
  const f = { q: one(sp.q), state: one(sp.state), city: one(sp.city) ?? preset.city, types: many(sp.type).length ? many(sp.type) : preset.type ? [preset.type] : [], trades: many(sp.trade), radius: one(sp.radius), page: one(sp.page) ?? "1", page_size: "24" };
  const page = Number(f.page) || 1;
  const jar = await cookies();
  const userId = readSessionUserId(jar.get(SESSION_COOKIE)?.value);
  const admin = isAdminCookie(jar.get(ADMIN_COOKIE_NAME)?.value); // the website admin sees a link to add a company profile
  const member = Boolean(userId);
  // a member who has already added their company is not asked to add it again
  const added = userId ? Boolean(await db.memberCompany.findUnique({ where: { userId }, select: { userId: true } }).catch(() => null)) : false;
  const search = { q: f.q, city: f.city, radius: f.radius, state: f.state, types: f.types, trades: f.trades };
  const [res, cities, trades] = await Promise.all([listDirectory({ ...search, page, page_size: 24 }, member), directoryCities(), directoryTrades(search, 60)]);
  const pin = pincodeSearch(f.city);
  const km = cleanRadius(f.radius);
  const centre = km ? searchCentre(f.city) : null;

  // a link to the same search with some values changed (undefined removes one); the filters always go to /contractors, the page numbers stay on this page's own address
  const href = (change: Record<string, string | string[] | undefined>, to = "/contractors") => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: f.q, state: f.state, city: f.city, radius: f.radius, type: f.types, trade: f.trades, ...change })) for (const x of Array.isArray(v) ? v : v ? [v] : []) qs.append(k, x);
    const s = qs.toString();
    return s ? `${to}?${s}` : to;
  };
  const pageLink = (p: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: f.q, state: f.state, city: sp.city ? f.city : undefined, radius: f.radius, type: sp.type ? f.types : undefined, trade: f.trades, page: String(p) })) for (const x of Array.isArray(v) ? v : v ? [v] : []) qs.append(k, x);
    return `${basePath}?${qs}`;
  };
  const tradeCount = new Map(trades.map((t) => [t.value.toLowerCase(), t.count]));
  const hasType = (t: string) => f.types.some((x) => x.toLowerCase() === t.toLowerCase());
  // before any company lists a trade the column offers the specialties a company can pick
  const specialtyList = SPECIALTIES.map((value) => ({ value, count: tradeCount.get(value.toLowerCase()) ?? 0 }));
  const tradeList = hasType("Subcontractor") ? [...specialtyList, ...trades.filter((t) => !SPECIALTIES.some((s) => s.toLowerCase() === t.value.toLowerCase()))] : trades.length > 0 ? trades : specialtyList;

  // each section has a chevron that opens and closes it; the tick lists scroll inside it
  const lists = (
    <div className="border-t border-slate-200">
      <FilterSection title="Company type">
        <TickList
          options={COMPANY_TYPES.map((t) => ({ value: t, label: typeLabel(t) }))}
          selected={f.types}
          base={href({ type: undefined, page: undefined })}
          param="type"
          noun="types"
        />
      </FilterSection>

      <FilterSection title="Trades / Specialization">
        <TickList
          options={tradeList}
          selected={f.trades}
          base={href({ trade: undefined, page: undefined })}
          param="trade"
          search={{ placeholder: "Search trade", label: "Search the trades and specializations" }}
          noun="trades"
        />
      </FilterSection>
    </div>
  );

  return (
    <div>
      <LocationBand
        city={f.city}
        hidden={Object.fromEntries(Object.entries({ q: f.q, state: f.state, type: f.types, trade: f.trades, radius: f.radius }).filter((e): e is [string, string | string[]] => Array.isArray(e[1]) ? e[1].length > 0 : Boolean(e[1])))}
        listId="directory-cities"
        heading={heading}
        intro={intro}
      />

      {/* every state, city, trade and kind of business with a listed company, one click from the list (and followable links for search engines) */}
      <DirectoryBrowse state={f.state} city={f.city} q={f.q} />

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="space-y-6 text-slate-700">
          <form method="get" action="/contractors" className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Location</h2>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                name="city"
                list="directory-cities"
                defaultValue={f.city}
                placeholder="Search city, state or pincode"
                aria-label="Pincode, city or area"
                inputMode="search"
                className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-navy"
              />
            </div>
            <UseMyLocation />
            <datalist id="directory-cities">
              {cities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <label className="block text-xs font-medium text-slate-600">
              Radius
              <select name="radius" defaultValue={f.radius ?? ""} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900">
                <option value="">Only this place</option>
                {RADIUS_CHOICES.map((r) => (
                  <option key={r} value={r}>
                    {r} km
                  </option>
                ))}
              </select>
            </label>
            {f.types.map((x) => (
              <input key={x} type="hidden" name="type" value={x} />
            ))}
            {f.trades.map((t) => (
              <input key={t} type="hidden" name="trade" value={t} />
            ))}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                name="q"
                defaultValue={f.q}
                placeholder="Company, keyword or product"
                aria-label="Search by company, keyword or product"
                className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-navy"
              />
            </div>
            <select name="state" defaultValue={f.state ?? ""} aria-label="State" className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">All states</option>
              {STATES.map((s) => (
                <option key={s.slug} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
            <button className="w-full rounded-md bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:opacity-90">Search</button>
          </form>

          <details className="rounded-md border border-slate-200 bg-white p-3 lg:hidden">
            <summary className="cursor-pointer text-sm font-semibold text-slate-900">
              Company type and Trades / Specialization{f.types.length || f.trades.length ? ` (${[...f.types.map(typeLabel), ...f.trades].join(", ")})` : ""}
            </summary>
            <div className="mt-3">{lists}</div>
          </details>
          <div className="hidden lg:block">{lists}</div>
        </aside>

        <div className="min-w-0">
          {admin && (
            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-white px-4 py-3 text-sm">
              <span className="font-semibold text-slate-700">Admin</span>
              <Link href="/admin/companies#add" className="rounded-full bg-slate-900 px-4 py-1.5 font-semibold text-white hover:bg-slate-700">
                Add a company profile
              </Link>
              <Link href="/admin/companies" className="text-slate-600 hover:text-slate-900 hover:underline">
                Manage companies
              </Link>
            </div>
          )}
          {!res.ok ? (
            <p className="text-sm text-slate-600">
              Companies are temporarily unavailable. Please try again in a few minutes.
              {!added && (
                <>
                  {" "}You can still{" "}
                  <Link href="/add-company" className="font-medium text-brand-accent hover:underline">
                    add your company info
                  </Link>
                  .
                </>
              )}
            </p>
          ) : res.data.items.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
              <p className="font-medium text-slate-800">No companies to show yet.</p>
              <p className="mt-1 text-sm text-slate-500">{added ? "Try a different search or filter." : "Try a different search or filter, or add your own company."}</p>
              {(f.trades.length > 0 || f.types.length > 0 || f.state || f.q || f.city) && (
                <Link href="/contractors" className="mt-4 inline-block rounded-full border border-brand-navy px-5 py-2 text-sm font-semibold text-brand-navy">
                  Clear all filters
                </Link>
              )}
              {!added && (
                <Link href="/add-company" className="ml-2 mt-4 inline-block rounded-full bg-brand-accent px-5 py-2 text-sm font-semibold text-white hover:bg-brand-accent-light">
                  Add your company info
                </Link>
              )}
            </div>
          ) : (
            <>
              {/* the size of the whole directory is the admin's number (Acquisition dashboard), not a visitor's: the count shows only for a search or filter, where it answers "how many match" */}
              {(f.types.length > 0 || f.trades.length > 0 || f.q || f.city || f.state || km || pin) && (
                <p className="text-sm text-slate-500">
                  {res.data.total} {res.data.total === 1 ? "company" : "companies"}
                  {f.types.length > 0 && ` · ${f.types.map(typeLabel).join(" or ")}`}
                  {f.trades.length > 0 && ` · ${f.trades.join(" or ")}`}
                  {centre && km && ` within ${km} km of ${centre.city.replace(/(^|\s)\S/g, (m) => m.toUpperCase())}`}
                  {pin && ` in or near PIN ${pin.pin}${pin.city ? ` (${pin.city})` : ""}`}
                </p>
              )}
              {km && f.city && (
                <p className="mt-1 text-xs text-slate-400">
                  {centre ? "Distance is measured between city centres, not from the exact address." : `The distance of ${f.city} is not known here, so only companies in ${f.city} are shown.`}
                </p>
              )}
              {pin && <p className="mt-1 text-xs text-slate-400">Matched by the PIN code on each profile, nearest area first{pin.city ? `; companies with only a city on file are matched by ${pin.city}` : ""}.</p>}
              <ContractorCards items={res.data.items} member={member} tradeHref={(t) => href({ trade: t, page: undefined })} />
              {res.data.pages > 1 && (
                <nav className="mt-8 flex justify-center gap-3 text-sm" aria-label="Pagination">
                  {page > 1 && (
                    <Link href={pageLink(page - 1)} className="rounded-md border border-slate-300 px-4 py-2 hover:border-slate-400">
                      Previous
                    </Link>
                  )}
                  {page < res.data.pages && (
                    <Link href={pageLink(page + 1)} className="rounded-md border border-slate-300 px-4 py-2 hover:border-slate-400">
                      Next
                    </Link>
                  )}
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
