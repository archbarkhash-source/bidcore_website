"use client";

import Link from "next/link";
import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { ArrowUpDown, CalendarClock, Check, ChevronDown, Clock, Search, SlidersHorizontal, Sparkles, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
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

type SortChoice = { value: string; text: string; icon: LucideIcon; href: string };

/** The orders as links with an icon each; the one in use is tinted and ticked. */
function SortList({ choices, current }: { choices: SortChoice[]; current: string }) {
  return (
    <ul className="space-y-0.5">
      {choices.map((c) => {
        const on = c.value === current;
        return (
          <li key={c.text}>
            <Link
              href={c.href}
              aria-current={on ? "true" : undefined}
              className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition ${on ? "bg-orange-50 font-semibold text-brand-navy" : "text-slate-600 hover:bg-slate-100"}`}
            >
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${on ? "bg-orange-500 text-white" : "bg-slate-100 text-slate-500"}`}>
                <c.icon className="h-4 w-4" aria-hidden />
              </span>
              <span className="flex-1 whitespace-nowrap">{c.text}</span>
              {on && <Check className="h-4 w-4 text-orange-600" aria-hidden />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Mobile and tablet: the same list behind one button. Closes on a tap outside or Escape. */
function SortMenu({ choices, current }: { choices: SortChoice[]; current: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  const chosen = choices.find((c) => c.value === current) ?? choices[0];

  return (
    <div ref={box} className="relative lg:hidden">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-1.5 whitespace-nowrap py-2 text-sm font-medium text-slate-700">
        <ArrowUpDown className="h-4 w-4 text-orange-500" aria-hidden />
        <span className="sr-only">Sort by </span>
        {chosen.text}
        <ChevronDown className={`h-4 w-4 text-slate-400 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-20 mt-1 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
          <SortList choices={choices} current={current} />
        </div>
      )}
    </div>
  );
}

/**
 * Search, status, sort and filters of /tenders as one GET form, laid out around the results (`children`).
 * Desktop: sort and filters in a left column, always open. Smaller screens: a search row, one slim row, and a panel that stays closed until it is asked for.
 */
export default function TenderFilters({
  values,
  states,
  categories,
  organizations = [],
  cities = [],
  categoryCounts = {},
  stateCounts = {},
  typeCounts = {},
  aside,
  children,
}: {
  values: FilterValues;
  states: string[];
  categories: string[];
  organizations?: string[];
  cities?: string[];
  categoryCounts?: Record<string, number>;
  stateCounts?: Record<string, number>;
  typeCounts?: Record<string, number>;
  aside?: ReactNode; // a right-hand column on wide screens (the page shows it under the results on smaller ones)
  children: ReactNode;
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
  const sorts: [string, string, LucideIcon][] = [
    ["", searching ? "Best match" : "Newest", searching ? Sparkles : Clock],
    ...(searching ? ([["newest", "Newest", Clock]] as [string, string, LucideIcon][]) : []),
    ["closing_soon", "Closing soonest", CalendarClock],
    ["value_high", "Highest value", TrendingUp],
    ["value_low", "Lowest value", TrendingDown],
  ];
  const sort = sorts.some(([v]) => v === values.sort) ? (values.sort as string) : "";
  const choices: SortChoice[] = sorts.map(([v, text, icon]) => ({ value: v, text, icon, href: tendersHref({ ...values }, { sort: v || undefined }) }));

  const submit = (el: HTMLInputElement) => el.form?.requestSubmit();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    // The same GET the form would make, without the empty fields, so the address stays short and shareable.
    e.preventDefault();
    const fields = [...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)]);
    window.location.assign(tendersHref(Object.fromEntries(fields)));
  };

  return (
    <div className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)_15rem] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-6">
    <form method="get" action="/tenders" onSubmit={onSubmit} role="search" className="contents">
      <input type="hidden" name="sort" value={sort} />
      <div className="flex gap-2 lg:col-start-1 lg:row-start-1">
        <div className="flex min-w-0 flex-1 items-center rounded-lg border border-slate-200 bg-white focus-within:border-brand-navy focus-within:ring-2 focus-within:ring-brand-navy/10">
          <button type="submit" aria-label="Search" className="flex h-11 w-11 shrink-0 items-center justify-center text-slate-400 hover:text-brand-accent">
            <Search className="h-5 w-5" />
          </button>
          <input
            type="search"
            name="q"
            defaultValue={values.q}
            placeholder="Search by keywords"
            aria-label="Search by keywords: work, organisation, place or reference number"
            enterKeyHint="search"
            className="h-11 w-full min-w-0 bg-transparent pr-3 text-base text-slate-900 outline-none placeholder:text-slate-400"
          />
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="tender-filter-panel"
          className={`flex h-[46px] shrink-0 lg:hidden items-center gap-2 rounded-lg border bg-white px-3.5 text-sm font-medium ${open ? "border-brand-navy text-brand-navy" : "border-slate-200 text-slate-700 hover:border-slate-400"}`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span className="sr-only sm:not-sr-only">Filters</span>
          {inUse > 0 && <span className="rounded-full bg-brand-navy px-1.5 text-xs text-white">{inUse}</span>}
        </button>
      </div>

      <div className="mt-2 flex items-center justify-between gap-3 border-b border-slate-200 lg:col-start-2 lg:row-start-1 lg:mt-0 lg:self-end">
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
        <SortMenu choices={choices} current={sort} />
      </div>

      <div id="tender-filter-panel" className={`${open ? "block" : "hidden"} mt-3 rounded-lg border border-slate-200 bg-white p-4 lg:col-start-1 lg:row-start-2 lg:mt-4 lg:block lg:rounded-xl`}>
        <div className="hidden border-b border-slate-100 pb-4 lg:block">
          <p className="mb-2 flex items-center gap-2 text-sm font-bold text-brand-navy">
            <ArrowUpDown className="h-4 w-4 text-orange-500" aria-hidden /> Sort by
          </p>
          <SortList choices={choices} current={sort} />
        </div>
        <p className="mb-3 mt-4 hidden items-center gap-2 text-sm font-bold text-brand-navy lg:flex">
          <SlidersHorizontal className="h-4 w-4 text-orange-500" aria-hidden /> Filters
          {inUse > 0 && <span className="rounded-full bg-brand-navy px-1.5 text-xs text-white">{inUse}</span>}
        </p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-1">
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
          <label className={`${label} col-span-2 lg:col-span-1`}>
            Any of these words
            <input name="keywords" defaultValue={values.keywords} placeholder="e.g. waterproofing, painting" className={field} />
          </label>
        </div>
        <div className="mt-4 flex items-center justify-end gap-4 lg:justify-between">
          <Link href="/tenders" className="text-sm text-slate-500 hover:text-brand-accent">
            Clear
          </Link>
          <button type="submit" className="rounded-md bg-brand-navy px-5 py-2 text-sm font-semibold text-white hover:opacity-90">
            Show results
          </button>
        </div>
      </div>
    </form>
      <div className="mt-4 min-w-0 lg:col-start-2 lg:row-start-2">{children}</div>
      {aside && <aside className="hidden xl:sticky xl:top-28 xl:col-start-3 xl:row-start-2 xl:mt-4 xl:block">{aside}</aside>}
    </div>
  );
}
