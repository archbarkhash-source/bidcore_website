import Link from "next/link";
import { cookies } from "next/headers";
import { Search } from "lucide-react";
import ContractorCards from "@/components/ContractorCards";
import { DIRECTORY_TYPES } from "@/lib/directory-core";
import { db } from "@/lib/db";
import { directoryCities, listDirectory } from "@/lib/directory";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { STATES } from "@/lib/data";

// The Bidcore company directory as a list: /contractors and the category pages (/contractors/epc-contractors, /contractors/mumbai ...). The Bidcore directory is built
// city by city (Mumbai first, then Delhi); the type names are the ones the directory stores. A visitor's cards carry the contact MASKED and blurred; a signed-in
// member's carry the real values, so the pages using this list must be rendered for each request (never cached). Read straight from this site's database.
const COMPANY_TYPES = DIRECTORY_TYPES;

export type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export default async function ContractorsList({
  sp,
  basePath = "/contractors",
  preset = {},
  heading = "Companies on Bidcore",
  intro = "Contractors, consultants and PMC, architects, developers and suppliers. Signed-in members can see contact details.",
}: {
  sp: SP;
  basePath?: string;
  preset?: { type?: string; city?: string };
  heading?: string;
  intro?: string;
}) {
  const f = { q: one(sp.q), state: one(sp.state), city: one(sp.city) ?? preset.city, type: one(sp.type) ?? preset.type, page: one(sp.page) ?? "1", page_size: "24" };
  const page = Number(f.page) || 1;
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  const member = Boolean(userId);
  // a member who has already added their company is not asked to add it again
  const added = userId ? Boolean(await db.memberCompany.findUnique({ where: { userId }, select: { userId: true } }).catch(() => null)) : false;
  const res = await listDirectory({ q: f.q, city: f.city, state: f.state, type: f.type, page, page_size: 24 }, member);
  const cities = await directoryCities();
  const link = (p: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: f.q, state: f.state, city: sp.city ? f.city : undefined, type: sp.type ? f.type : undefined, page: String(p) })) if (v) qs.set(k, v);
    return `${basePath}?${qs}`;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{heading}</h1>
          <p className="mt-1 text-sm text-slate-500">{intro}</p>
        </div>
        {!added && (
          <Link href="/add-company" className="rounded-full bg-brand-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90">
            + Add your company info
          </Link>
        )}
      </div>

      <form method="get" action="/contractors" className="mt-6 flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <input
          name="city"
          list="directory-cities"
          defaultValue={f.city}
          placeholder="City or area"
          aria-label="City or area"
          className="w-44 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-navy"
        />
        <datalist id="directory-cities">
          {cities.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <select name="state" defaultValue={f.state ?? ""} aria-label="State" className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">All states</option>
          {STATES.map((s) => (
            <option key={s.slug} value={s.name}>
              {s.name}
            </option>
          ))}
        </select>
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            name="q"
            defaultValue={f.q}
            placeholder="Search by company, keyword or product"
            className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-navy"
          />
        </div>
        <select name="type" defaultValue={f.type ?? ""} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">All company types</option>
          {COMPANY_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <button className="rounded-md bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:opacity-90">Search</button>
      </form>

      {!res.ok ? (
        <p className="mt-8 text-sm text-slate-600">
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
        <div className="mt-8 rounded-lg border border-slate-200 bg-white p-8 text-center">
          <p className="font-medium text-slate-800">No companies to show yet.</p>
          <p className="mt-1 text-sm text-slate-500">{added ? "Try a different search or filter." : "Try a different search or filter, or add your own company."}</p>
          {!added && (
            <Link href="/add-company" className="mt-4 inline-block rounded-full bg-brand-accent px-5 py-2 text-sm font-semibold text-white hover:bg-brand-accent-light">
              Add your company info
            </Link>
          )}
        </div>
      ) : (
        <>
          <p className="mt-6 text-sm text-slate-500">{res.data.total} {res.data.total === 1 ? "company" : "companies"}</p>
          <ContractorCards items={res.data.items} member={member} />
          {res.data.pages > 1 && (
            <nav className="mt-8 flex justify-center gap-3 text-sm" aria-label="Pagination">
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
    </div>
  );
}
