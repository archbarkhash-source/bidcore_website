"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { MAX_KEYWORDS, parseKeywords } from "@/lib/company-profile-core";
import { SPECIALTIES } from "@/lib/data";

// Search keywords as chips: type one and press Enter (or comma) to add it, tap a suggestion to add it, tap x to remove one. The value is the comma-separated text the save
// request already takes, so the form around it does not change.
const GROUPS: { title: string; items: string[] }[] = [
  { title: "Civil, roads and concrete", items: ["Civil works", "RCC & concrete works", "Concrete roads", "Paver blocks", "Paver block flooring", "Road works", "Road marking & signage", "Storm water drains", "Compound walls", "Earthwork", "Excavation & foundation", "Brickwork & masonry", "Plastering", "Bridge works", "Water supply", "Underground water tanks", "Demolition", "Scaffolding"] },
  { title: "PEB, steel and roofing", items: ["Pre-engineered buildings (PEB)", "Industrial sheds", "Clear span & multi span buildings", "Mezzanine floors", "Crane gantry systems", "Structural steel", "Steel trusses", "Roofing & cladding", "PPGI & PUF panel roofing", "Polycarbonate roofing", "Metal deck roofing"] },
  { title: "Flooring and painting", items: ["Industrial flooring", "Trimix flooring", "Epoxy flooring", "PU flooring", "Polished concrete flooring", "Floor coating", "Vinyl flooring", "Industrial painting", "Anti-corrosive painting", "Waterproofing"] },
  { title: "Water, fire and plant foundations", items: ["Fire hydrant works", "Fire water tanks & pump rooms", "Fire fighting", "Effluent treatment plant (ETP)", "Sewage treatment plant (STP)", "Machinery foundations", "CNC & press foundations", "Conveyor & paint booth foundations"] },
  { title: "Interior and finishing", items: ["Interior fit-out", "False ceiling", "Partitions", "Doors & windows", "Wall finishes", "Furniture & carpentry", "Plumbing & pantry", "Modular kitchen"] },
  { title: "Other", items: ["Design & build", "Construction management", "Turnkey projects", "Industrial buildings", "Warehouses & factories"] },
];
// The old specialties not named above stay offered, under Other. A keyword is listed once, whichever way it is spelled in capitals.
const SUGGESTION_GROUPS = (() => {
  const seen = new Set<string>();
  const once = (list: string[]) => list.filter((k) => !seen.has(k.toLowerCase()) && !!seen.add(k.toLowerCase()));
  const groups = GROUPS.slice(0, -1).map((g) => ({ title: g.title, items: once(g.items) }));
  const other = once([...GROUPS[GROUPS.length - 1].items, ...SPECIALTIES, "Vinyl flooring", "Industrial shed"]);
  return [...groups, { title: "Other", items: other }].filter((g) => g.items.length > 0);
})();

/** `compact` is for a small box (the keywords of one product): no list of suggestions, a lower limit and its own label. */
export default function KeywordPicker({ value, onChange, compact = false, max = MAX_KEYWORDS, label = "Search keywords", hint = "what a buyer would type to find you" }: { value: string; onChange: (v: string) => void; compact?: boolean; max?: number; label?: string; hint?: string }) {
  const [draft, setDraft] = useState("");
  const chosen = parseKeywords(value);
  const has = (k: string) => chosen.some((x) => x.toLowerCase() === k.toLowerCase());
  const full = chosen.length >= max;
  const set = (list: string[]) => onChange(list.join(", "));
  const add = (raw: string) => {
    const more = parseKeywords(raw).filter((k) => !has(k));
    if (more.length) set([...chosen, ...more].slice(0, max));
    setDraft("");
  };

  return (
    <div>
      <p className="text-sm font-medium text-slate-700">
        {label} <span className="font-normal text-slate-400">({hint}; {chosen.length} of {max})</span>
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
      {!compact && <p className="mt-3 text-xs font-medium text-slate-500">Tap to add</p>}
      {!compact && SUGGESTION_GROUPS.map((g) => {
        const left = g.items.filter((x) => !has(x));
        if (!left.length) return null;
        return (
          <div key={g.title} className="mt-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{g.title}</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {left.map((x) => (
                <button
                  key={x}
                  type="button"
                  disabled={full}
                  onClick={() => set([...chosen, x])}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-600 hover:border-brand-accent hover:text-brand-accent disabled:opacity-40"
                >
                  <Plus className="h-3 w-3" />
                  {x}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
