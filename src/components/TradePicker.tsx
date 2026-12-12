"use client";

import { useState } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import { tradesFor } from "@/lib/data";

// Trades / specializations chosen from a list instead of typed: tap to select, tap again to remove, search the list, and add one that is not listed. The value is the
// comma-separated text the form already sends.
const MAX = 15;

const split = (v: string) => v.split(",").map((x) => x.trim()).filter(Boolean);

export default function TradePicker({ value, onChange, companyType }: { value: string; onChange: (v: string) => void; companyType?: string }) {
  const [text, setText] = useState("");
  const chosen = split(value);
  const has = (k: string) => chosen.some((x) => x.toLowerCase() === k.toLowerCase());
  const full = chosen.length >= MAX;
  const set = (list: string[]) => onChange(list.join(", "));
  const toggle = (k: string) => (has(k) ? set(chosen.filter((x) => x.toLowerCase() !== k.toLowerCase())) : !full && set([...chosen, k]));

  const options = [...new Set([...tradesFor(companyType), ...chosen])]; // a trade already saved but not in the list stays selectable
  const q = text.trim().toLowerCase();
  const shown = options.filter((o) => o.toLowerCase().includes(q));
  const canAdd = q.length > 1 && !options.some((o) => o.toLowerCase() === q);

  return (
    <div>
      <p className="text-sm font-medium text-slate-700">
        Trades / specializations <span className="font-normal text-slate-400">(choose from the list; {chosen.length} of {MAX})</span>
      </p>
      {chosen.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {chosen.map((k) => (
            <span key={k} className="inline-flex items-center gap-1 rounded-full bg-brand-navy px-2.5 py-1 text-xs font-medium text-white">
              {k}
              <button type="button" onClick={() => toggle(k)} aria-label={`Remove ${k}`} className="rounded-full hover:bg-white/20">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="mt-2 rounded-md border border-slate-300 bg-white">
        <div className="relative border-b border-slate-200">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (shown.length === 1) toggle(shown[0]);
                else if (canAdd) {
                  toggle(text.trim());
                  setText("");
                }
              }
            }}
            placeholder="Search the list"
            aria-label="Search trades and specializations"
            maxLength={40}
            className="w-full rounded-t-md border-0 py-2 pl-9 pr-3 text-sm outline-none"
          />
        </div>
        <ul className="grid max-h-52 grid-cols-1 gap-x-3 overflow-y-auto p-1.5 sm:grid-cols-2">
          {shown.map((o) => {
            const on = has(o);
            return (
              <li key={o}>
                <button
                  type="button"
                  onClick={() => toggle(o)}
                  disabled={!on && full}
                  aria-pressed={on}
                  className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm disabled:opacity-40 ${on ? "bg-orange-50 font-semibold text-brand-navy" : "text-slate-700 hover:bg-slate-100"}`}
                >
                  <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${on ? "border-orange-500 bg-orange-500 text-white" : "border-slate-300"}`}>{on && <Check className="h-3 w-3" />}</span>
                  {o}
                </button>
              </li>
            );
          })}
          {shown.length === 0 && !canAdd && <li className="px-2 py-1.5 text-sm text-slate-400">Nothing matches.</li>}
        </ul>
        {canAdd && (
          <button
            type="button"
            disabled={full}
            onClick={() => {
              toggle(text.trim());
              setText("");
            }}
            className="flex w-full items-center gap-1.5 border-t border-slate-200 px-3 py-2 text-left text-sm font-medium text-brand-accent hover:bg-slate-50 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" /> Add &ldquo;{text.trim()}&rdquo; as your own
          </button>
        )}
      </div>
    </div>
  );
}
