"use client";

import { FormEvent, useState } from "react";
import { EMPLOYEE_RANGES, PAYMENT_MODES, PROPERTY_TYPES, TURNOVER_RANGES, type BusinessDetails } from "@/lib/company-profile-core";

// The business details part of the profile editor.
const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const label = "block text-sm font-medium text-slate-700";

export default function BusinessDetailsForm({ initial, busy, save }: { initial: BusinessDetails; busy: boolean; save: (b: Record<string, unknown>) => void }) {
  const [d, setD] = useState({
    summary: initial.summary ?? "",
    established: initial.established ? String(initial.established) : "",
    employees: initial.employees ?? "",
    turnover: initial.turnover ?? "",
    gstin: initial.gstin ?? "",
    udyam: initial.udyam ?? "",
    payment_modes: initial.payment_modes,
    property_types: initial.property_types,
  });
  const set = (k: keyof typeof d, v: string) => setD((x) => ({ ...x, [k]: v }));

  function submit(e: FormEvent) {
    e.preventDefault();
    save(d);
  }

  const select = (k: "employees" | "turnover", title: string, options: readonly string[]) => (
    <label className={label}>
      {title}
      <select className={input} value={d[k]} onChange={(e) => set(k, e.target.value)}>
        <option value="">Not shown</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );

  const ticks = (k: "payment_modes" | "property_types", title: string, options: readonly string[]) => (
    <fieldset className="sm:col-span-2">
      <legend className={label}>{title}</legend>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-700">
        {options.map((o) => (
          <label key={o} className="flex items-center gap-1.5">
            <input type="checkbox" checked={d[k].includes(o)} onChange={(e) => setD((x) => ({ ...x, [k]: e.target.checked ? [...x[k], o] : x[k].filter((v) => v !== o) }))} />
            {o}
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <form onSubmit={submit}>
      <h3 className="text-sm font-semibold text-slate-900">Business details</h3>
      <p className="text-xs text-slate-500">All optional. Only what you fill in is shown.</p>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <label className={`${label} sm:col-span-2`}>
          Business summary
          <textarea className={input} rows={2} maxLength={600} value={d.summary} onChange={(e) => set("summary", e.target.value)} placeholder="Flooring contractor for vinyl, wooden and epoxy flooring." />
        </label>
        <label className={label}>
          Year of establishment
          <input className={input} inputMode="numeric" maxLength={4} value={d.established} onChange={(e) => set("established", e.target.value.replace(/\D/g, ""))} placeholder="2020" />
        </label>
        {select("employees", "Number of employees", EMPLOYEE_RANGES)}
        {select("turnover", "Yearly turnover", TURNOVER_RANGES)}
        <label className={label}>
          GSTIN <span className="font-normal text-slate-400">(shown partly)</span>
          <input className={input} maxLength={15} value={d.gstin} onChange={(e) => set("gstin", e.target.value.toUpperCase())} autoComplete="off" />
        </label>
        <label className={label}>
          Udyam number <span className="font-normal text-slate-400">(shown partly)</span>
          <input className={input} maxLength={19} value={d.udyam} onChange={(e) => set("udyam", e.target.value.toUpperCase())} placeholder="UDYAM-TN-00-0000000" autoComplete="off" />
        </label>
        {ticks("property_types", "Properties served", PROPERTY_TYPES)}
        {ticks("payment_modes", "Modes of payment", PAYMENT_MODES)}
      </div>
      <button type="submit" disabled={busy} className="mt-3 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
        Save business details
      </button>
    </form>
  );
}
