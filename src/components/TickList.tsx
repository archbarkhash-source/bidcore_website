"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Search } from "lucide-react";

export interface TickOption {
  value: string; // what goes in the address
  label?: string; // what is read (the value when left out)
  count?: number;
}

// A list of filter choices with tick boxes, used for the company types and the trades / specializations: tick as many as you like, then show the results. A company is shown
// when it matches ANY of the ticked choices. `base` is the address of the current search without this filter; the ticked ones are added to it as repeated `param` values.
export default function TickList({
  options,
  selected,
  base,
  param,
  search,
  noun,
}: {
  options: TickOption[];
  selected: string[];
  base: string;
  param: string;
  search?: { placeholder: string; label: string }; // a small search box above the list (for a long list)
  noun: string; // "types" / "trades", for the button's words
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [ticked, setTicked] = useState<string[]>(selected);
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const has = (list: string[], v: string) => list.some((x) => same(x, v));
  // a choice already in the address but not in the list stays in it
  const all: TickOption[] = [...options, ...selected.filter((s) => !options.some((o) => same(o.value, s))).map((value): TickOption => ({ value }))];
  const shown = all.filter((o) => (o.label ?? o.value).toLowerCase().includes(text.trim().toLowerCase()));
  const changed = ticked.length !== selected.length || ticked.some((t) => !has(selected, t));
  const toggle = (v: string) => setTicked((t) => (has(t, v) ? t.filter((x) => !same(x, v)) : [...t, v]));
  const go = (list: string[]) => router.push(list.reduce((url, t) => `${url}${url.includes("?") ? "&" : "?"}${param}=${encodeURIComponent(t)}`, base));

  return (
    <div>
      {search && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={search.placeholder}
            aria-label={search.label}
            className="w-full rounded-md border border-slate-300 py-1.5 pl-8 pr-2 text-sm outline-none focus:border-brand-navy"
          />
        </div>
      )}
      <ul className={`${search ? "mt-2 " : ""}max-h-64 overflow-y-auto pr-1`}>
        {shown.map((o) => {
          const on = has(ticked, o.value);
          return (
            <li key={o.value}>
              <label className={`flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-slate-100 ${on ? "font-semibold text-brand-navy" : "text-slate-700"}`}>
                <input type="checkbox" checked={on} onChange={() => toggle(o.value)} className="peer sr-only" />
                <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border peer-focus-visible:ring-2 peer-focus-visible:ring-brand-navy/30 ${on ? "border-orange-500 bg-orange-500 text-white" : "border-slate-300 bg-white"}`}>
                  {on && <Check className="h-3 w-3" aria-hidden />}
                </span>
                <span className="flex-1">{o.label ?? o.value}</span>
                {o.count ? <span className="text-xs font-normal text-slate-400">{o.count}</span> : null}
              </label>
            </li>
          );
        })}
        {shown.length === 0 && <li className="px-2 py-1 text-sm text-slate-400">Nothing matches.</li>}
      </ul>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" disabled={!changed} onClick={() => go(ticked)} className="rounded-md bg-brand-navy px-4 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40">
          {ticked.length > 0 ? `Show results (${ticked.length} ticked)` : `Show all ${noun}`}
        </button>
        {(ticked.length > 0 || selected.length > 0) && (
          <button type="button" onClick={() => go([])} className="text-sm text-slate-500 hover:text-brand-accent">
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
