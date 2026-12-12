"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { MAX_KEYWORDS, parseKeywords } from "@/lib/company-profile-core";
import { SPECIALTIES } from "@/lib/data";

// Search keywords as chips: type one and press Enter (or comma) to add it, tap a suggestion to add it, tap x to remove one. The value is the comma-separated text the save
// request already takes, so the form around it does not change.
const SUGGESTED = [
  ...SPECIALTIES,
  "Epoxy flooring",
  "Vinyl flooring",
  "False ceiling",
  "Modular kitchen",
  "Turnkey projects",
  "Industrial shed",
  "Road works",
  "Bridge works",
  "Water supply",
  "Earthwork",
  "Demolition",
  "Scaffolding",
  "Interior fit-out",
  "Civil works",
];

export default function KeywordPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [draft, setDraft] = useState("");
  const chosen = parseKeywords(value);
  const has = (k: string) => chosen.some((x) => x.toLowerCase() === k.toLowerCase());
  const full = chosen.length >= MAX_KEYWORDS;
  const set = (list: string[]) => onChange(list.join(", "));
  const add = (raw: string) => {
    const more = parseKeywords(raw).filter((k) => !has(k));
    if (more.length) set([...chosen, ...more]);
    setDraft("");
  };

  return (
    <div>
      <p className="text-sm font-medium text-slate-700">
        Search keywords <span className="font-normal text-slate-400">(what a buyer would type to find you; {chosen.length} of {MAX_KEYWORDS})</span>
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 rounded-md border border-slate-300 bg-white p-2 focus-within:border-brand-navy">
        {chosen.map((k) => (
          <span key={k} className="inline-flex items-center gap-1 rounded-full bg-brand-navy px-2.5 py-1 text-xs font-medium text-white">
            {k}
            <button type="button" onClick={() => set(chosen.filter((x) => x !== k))} aria-label={`Remove ${k}`} className="rounded-full hover:bg-white/20">
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          value={draft}
          disabled={full}
          onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setDraft(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (draft.trim()) add(draft);
            } else if (e.key === "Backspace" && !draft && chosen.length) set(chosen.slice(0, -1));
          }}
          onBlur={() => draft.trim() && add(draft)}
          maxLength={40}
          placeholder={full ? "You have added the most keywords allowed" : chosen.length ? "Add another" : "Type a keyword and press Enter"}
          aria-label="Add a search keyword"
          className="min-w-[10rem] flex-1 border-0 p-1 text-sm outline-none"
        />
      </div>
      <p className="mt-3 text-xs font-medium text-slate-500">Tap to add</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {SUGGESTED.filter((s) => !has(s)).map((s) => (
          <button
            key={s}
            type="button"
            disabled={full}
            onClick={() => set([...chosen, s])}
            className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-600 hover:border-brand-accent hover:text-brand-accent disabled:opacity-40"
          >
            <Plus className="h-3 w-3" />
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
