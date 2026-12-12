"use client";

import { useEffect, useState } from "react";
import { COMPANY_LETTERS, COMPANY_SORTS, NO_FILTER, type CompanyFilter, type CompanySort } from "@/lib/admin-companies-core";
import { typeLabel } from "@/lib/directory-core";

// The search, A-Z letter, category, state, city and order controls of the admin company lists (Companies, Company verification, Profile completion).
// What is offered comes from /api/admin/companies?facets=1, so only categories, states and cities that exist are listed.
interface Facets {
  types: { value: string; n: number }[];
  states: { value: string; n: number }[];
  cities: { value: string; n: number }[];
}

const select = "mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";

export type Sorts = { value: string; label: string }[];

export default function CompanyFilterBar({
  value,
  onChange,
  sorts = COMPANY_SORTS,
  sort,
  onSort,
}: {
  value: CompanyFilter;
  onChange: (f: CompanyFilter) => void;
  /** The orders on offer; for a list with its own (Profile completion) pass them with `sort` / `onSort`. */
  sorts?: Sorts;
  sort?: string;
  onSort?: (s: string) => void;
}) {
  const [facets, setFacets] = useState<Facets>({ types: [], states: [], cities: [] });
  useEffect(() => {
    let live = true;
    fetch(`/api/admin/companies?facets=1&state=${encodeURIComponent(value.state)}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Facets>) : null))
      .then((f) => live && f && setFacets(f))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [value.state]);

  const set = (patch: Partial<CompanyFilter>) => onChange({ ...value, ...patch });
  const active = value.q || value.letter || value.type || value.state || value.city;
  const order = sort ?? value.sort;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs font-medium text-slate-600 lg:col-span-1">
          Search
          <input type="search" className={select} placeholder="Name, city or category" value={value.q} onChange={(e) => set({ q: e.target.value, letter: "" })} />
        </label>
        <label className="text-xs font-medium text-slate-600">
          Category
          <select className={select} value={value.type} onChange={(e) => set({ type: e.target.value })}>
            <option value="">All categories</option>
            {facets.types.map((t) => (
              <option key={t.value} value={t.value}>
                {typeLabel(t.value)} ({t.n})
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600">
          State
          <select className={select} value={value.state} onChange={(e) => set({ state: e.target.value, city: "" })}>
            <option value="">All states</option>
            {facets.states.map((s) => (
              <option key={s.value} value={s.value}>
                {s.value} ({s.n})
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600">
          City
          <select className={select} value={value.city} onChange={(e) => set({ city: e.target.value })} disabled={!value.state}>
            <option value="">{value.state ? "All cities" : "Choose a state first"}</option>
            {facets.cities.map((c) => (
              <option key={c.value} value={c.value}>
                {c.value} ({c.n})
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600">
          Sort by
          <select className={select} value={order} onChange={(e) => (onSort ? onSort(e.target.value) : set({ sort: e.target.value as CompanySort }))}>
            {sorts.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Names starting with">
        <button type="button" aria-pressed={!value.letter} onClick={() => set({ letter: "" })} className={`rounded px-2 py-1 text-xs font-semibold ${!value.letter ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
          All
        </button>
        {COMPANY_LETTERS.map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={value.letter === l}
            onClick={() => set({ letter: value.letter === l ? "" : l, q: "" })}
            className={`h-7 w-7 rounded text-xs font-semibold ${value.letter === l ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
          >
            {l}
          </button>
        ))}
        {active && (
          <button type="button" className="ml-2 rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50" onClick={() => onChange({ ...NO_FILTER, sort: value.sort })}>
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
