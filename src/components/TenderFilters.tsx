"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { TENDER_TYPES, VALUE_BANDS, tendersHref } from "@/lib/tender-search";

export interface FilterValues {
  q?: string;
  status: string;
  sort?: string;
  keywords?: string;
  type?: string;
  category?: string;
  state?: string;
  city?: string;
  organization?: string;
  value_min?: string;
  value_max?: string;
  closing_within_days?: string;
}

const STATUSES = [
  ["open", "Open"],
  ["closed", "Closed"],
  ["all", "All"],
];

const field =
  "mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10";
const label = "block min-w-0 text-xs font-medium text-slate-500";

/** Search, status, sort and filters of /tenders as one GET form: a search row, one slim row, and a panel that stays closed until it is asked for. */
export default function TenderFilters({
  values,
  states,
  categories,
  organizations = [],
  cities = [],
  categoryCounts = {},
  stateCounts = {},
  typeCounts = {},
}: {
  values: FilterValues;
  states: string[];
  categories: string[];
  organizations?: string[];
  cities?: string[];
  categoryCounts?: Record<string, number>;
  stateCounts?: Record<string, number>;
  typeCounts?: Record<string, number>;
}) {
  const [open, setOpen] = useState(false);
  const min = values.value_min ?? "";
  const max = values.value_max ?? "";
  const band = VALUE_BANDS.findIndex((b) => b.min === min && b.max === max);
  // "custom" keeps a range that came in the address but is not one of the listed ones
  const [value, setValue] = useState(band >= 0 ? String(band) : min || max ? "custom" : "");
  const range = value === "custom" ? { min, max } : value === "" ? { min: "", max: "" } : VALUE_BANDS[Number(value)];

  const inUse = [values.keywords, values.type, values.category, values.state, values.city, values.organization, min || max, values.closing_within_days].filter(Boolean).length;

  // No sort chosen means best match while searching, newest otherwise; leaving it out of the choice keeps that behaviour.
  const searching = Boolean(values.q?.trim() || values.keywords?.trim());
  const sorts: [string, string][] = [
    ["", searching ? "Best match" : "Newest"],
    ...(searching ? ([["newest", "Newest"]] as [string, string][]) : []),
    ["closing_soon", "Closing soonest"],
    ["value_high", "Highest value"],
    ["value_low", "Lowest value"],
  ];

  const submit = (el: HTMLInputElement | HTMLSelectElement) => el.form?.requestSubmit();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    // The same GET the form would make, without the empty fields, so the address stays short and shareable.
    e.preventDefault();
    const fields = [...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)]);
    window.location.assign(tendersHref(Object.fromEntries(fields)));
  };

  return (
    <form method="get" action="/tenders" onSubmit={onSubmit} role="search">
      <div className="flex gap-2">
        <div className="flex min-w-0 flex-1 items-center rounded-lg border border-slate-200 bg-white focus-within:border-brand-navy focus-within:ring-2 focus-within:ring-brand-navy/10">
          <button type="submit" aria-label="Search" className="flex h-11 w-11 shrink-0 items-center justify-center text-slate-400 hover:text-brand-accent">
            <Search className="h-5 w-5" />
          </button>
          <input
            type="search"
            name="q"
            defaultValue={values.q}
            placeholder="Search tenders"
            aria-label="Search work, organisation, place or reference number"
            enterKeyHint="search"
            className="h-11 w-full min-w-0 bg-transparent pr-3 text-base text-slate-900 outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="tender-filter-panel"
          className={`flex h-[46px] shrink-0 items-center gap-2 rounded-lg border bg-white px-3.5 text-sm font-medium ${open ? "border-brand-navy text-brand-navy" : "border-slate-200 text-slate-700 hover:border-slate-400"}`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span className="sr-only sm:not-sr-only">Filters</span>
          {inUse > 0 && <span className="rounded-full bg-brand-navy px-1.5 text-xs text-white">{inUse}</span>}
        </button>
      </div>

      <div className="mt-2 flex items-center justify-between gap-3 border-b border-slate-200">
        <div role="radiogroup" aria-label="Tender status" className="flex">
          {STATUSES.map(([v, text]) => (
            <label key={v} className="cursor-pointer">
              <input type="radio" name="status" value={v} defaultChecked={values.status === v} onChange={(e) => submit(e.currentTarget)} className="peer sr-only" />
              <span className="-mb-px block border-b-2 border-transparent px-3 py-2 text-sm text-slate-500 peer-checked:border-brand-navy peer-checked:font-semibold peer-checked:text-brand-navy peer-focus-visible:bg-slate-200">
                {text}
              </span>
            </label>
          ))}
        </div>
        <select
          name="sort"
          aria-label="Sort by"
          defaultValue={sorts.some(([v]) => v === values.sort) ? values.sort : ""}
          onChange={(e) => submit(e.currentTarget)}
          className="min-w-0 cursor-pointer bg-transparent py-1.5 text-right text-sm text-slate-600 outline-none focus-visible:ring-2 focus-visible:ring-brand-navy/30"
        >
          {sorts.map(([v, text]) => (
            <option key={v} value={v}>
              {text}
            </option>
          ))}
        </select>
      </div>

      <div id="tender-filter-panel" className={`${open ? "block" : "hidden"} mt-3 rounded-lg border border-slate-200 bg-white p-4`}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <label className={`${label} col-span-2 md:col-span-1`}>
            Government or private
            <select name="type" defaultValue={values.type ?? ""} className={field}>
              <option value="">Any</option>
              {TENDER_TYPES.map(([v, text]) => (
                <option key={v} value={v}>
                  {typeCounts[v] ? `${text} (${typeCounts[v]})` : text}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Category
            <select name="category" defaultValue={values.category ?? ""} className={field}>
              <option value="">Any</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {categoryCounts[c] ? `${c} (${categoryCounts[c]})` : c}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            State
            <select name="state" defaultValue={values.state ?? ""} className={field}>
              <option value="">Any</option>
              {states.map((s) => (
                <option key={s} value={s}>
                  {stateCounts[s] ? `${s} (${stateCounts[s]})` : s}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            City
            <input name="city" list="tender-cities" defaultValue={values.city} placeholder="Any" className={field} />
            <datalist id="tender-cities">
              {cities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className={label}>
            Organisation
            <select name="organization" defaultValue={values.organization ?? ""} className={field}>
              <option value="">Any</option>
              {values.organization && !organizations.includes(values.organization) && <option value={values.organization}>{values.organization}</option>}
              {organizations.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Value
            <select value={value} onChange={(e) => setValue(e.target.value)} className={field}>
              <option value="">Any</option>
              {VALUE_BANDS.map((b, i) => (
                <option key={b.label} value={i}>
                  {b.label}
                </option>
              ))}
              {band < 0 && (min || max) && <option value="custom">Your own range</option>}
            </select>
            <input type="hidden" name="value_min" value={range.min} />
            <input type="hidden" name="value_max" value={range.max} />
          </label>
          <label className={label}>
            Closing within
            <select name="closing_within_days" defaultValue={values.closing_within_days ?? ""} className={field}>
              <option value="">Any time</option>
              {["3", "7", "15", "30"].map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </select>
          </label>
          <label className={`${label} col-span-2`}>
            Any of these words
            <input name="keywords" defaultValue={values.keywords} placeholder="e.g. waterproofing, painting" className={field} />
          </label>
        </div>
        <div className="mt-4 flex items-center justify-end gap-4">
          <Link href="/tenders" className="text-sm text-slate-500 hover:text-brand-accent">
            Clear
          </Link>
          <button type="submit" className="rounded-md bg-brand-navy px-5 py-2 text-sm font-semibold text-white hover:opacity-90">
            Show results
          </button>
        </div>
      </div>
    </form>
  );
}
