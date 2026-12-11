import { CheckCircle2 } from "lucide-react";
import type { BusinessDetails } from "@/lib/company-profile-core";

// "Business details" on a company page. The GSTIN and Udyam number arrive here already partly hidden.
export default function BusinessDetailsSection({ details: d }: { details: BusinessDetails }) {
  const facts = [
    ["Year of establishment", d.established ? String(d.established) : null],
    ["Number of employees", d.employees],
    ["Yearly turnover", d.turnover],
    ["GSTIN", d.gstin],
    ["Udyam number", d.udyam],
    ["Modes of payment", d.payment_modes.join(", ")],
  ].filter((f): f is [string, string] => Boolean(f[1]));
  return (
    <section className="mt-8 rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold text-slate-900">Business details</h2>
      {d.summary && (
        <div className="mt-3">
          <h3 className="text-xs text-slate-500">Business summary</h3>
          <p className="mt-1 text-sm text-slate-800">{d.summary}</p>
        </div>
      )}
      {facts.length > 0 && (
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className="mt-1 break-words text-sm text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {d.property_types.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <h3 className="text-sm font-semibold text-slate-900">Properties served</h3>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-700">
            {d.property_types.map((p) => (
              <li key={p} className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-slate-400" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-4 text-xs text-slate-400">As entered by the company or Bidcore. Bidcore has not verified these details.</p>
    </section>
  );
}
