"use client";

import { useEffect, useRef, useState } from "react";
import { Building2, MapPin, Send } from "lucide-react";

// The top of Find Contractors: a card with the three steps and the location box. When it scrolls out of sight a slim bar with the same box stays under the site header,
// so a visitor can change the place from anywhere in the list. Both send the same GET form to /contractors; the other filters travel as hidden fields.
function Place({ city, hidden, listId, compact }: { city?: string; hidden: Record<string, string | string[]>; listId: string; compact?: boolean }) {
  return (
    <form method="get" action="/contractors" className="flex w-full max-w-md items-stretch overflow-hidden rounded-md bg-white">
      {Object.entries(hidden).flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).map((x) => <input key={`${k}-${x}`} type="hidden" name={k} value={x} />))}
      <label className="relative flex-1">
        <span className="sr-only">Pincode, city or area</span>
        <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          name="city"
          list={listId}
          defaultValue={city}
          placeholder="Pincode, city or area"
          inputMode="search"
          tabIndex={compact ? -1 : 0}
          className={`h-full w-full border-0 pl-9 pr-3 text-slate-900 outline-none ${compact ? "py-2 text-sm" : "py-3.5 text-base"}`}
        />
      </label>
      <button tabIndex={compact ? -1 : 0} className={`bg-orange-500 px-5 font-semibold text-white transition hover:bg-orange-400 ${compact ? "text-sm" : "text-base"}`}>
        Get Started
      </button>
    </form>
  );
}

const STEPS = [
  { icon: MapPin, text: "Find contractors and professionals by pincode, city or trade" },
  { icon: Building2, text: "Prequalify: review business size, registrations and past projects, as declared by each company" },
  { icon: Send, text: "Send an enquiry, or invite them to quote on your tender" },
];

export default function LocationBand({ city, hidden, listId, heading, intro, action }: { city?: string; hidden: Record<string, string | string[]>; listId: string; heading: string; intro: string; action?: React.ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState<number | null>(null); // where the slim bar sits (the bottom of the site header); null while the card is in view

  useEffect(() => {
    const update = () => {
      const bottom = card.current?.getBoundingClientRect().bottom ?? 1;
      const header = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      setTop(bottom < header ? Math.max(0, header) : null);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <section className="bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 pb-6 pt-8 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{heading}</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">{intro}</p>
          </div>
          {action}
        </div>
        <div ref={card} className="mt-6 rounded-lg bg-brand-navy px-4 py-8 text-center text-white sm:px-8">
          <h2 className="text-xl font-bold sm:text-2xl">Get connected with qualified contractors &amp; local professionals</h2>
          <ul className="mx-auto mt-5 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-3">
            {STEPS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex flex-col items-center gap-2 text-sm text-white/80">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-500 text-white">
                  <Icon className="h-5 w-5" />
                </span>
                {text}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex justify-center">
            <Place city={city} hidden={hidden} listId={listId} />
          </div>
        </div>
      </div>

      <div
        style={top === null ? undefined : { top }}
        aria-hidden={top === null}
        className={`fixed inset-x-0 z-30 bg-brand-navy shadow-md transition-opacity duration-150 ${top === null ? "pointer-events-none opacity-0" : "opacity-100"}`}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 py-2 sm:px-6">
          <p className="hidden text-sm font-semibold text-white md:block">Get connected with qualified contractors and professionals.</p>
          <Place city={city} hidden={hidden} listId={listId} compact />
        </div>
      </div>
    </section>
  );
}
