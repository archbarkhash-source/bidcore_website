import type { FactGroup } from "@/lib/tender-facts";

// The tender's facts, a card per group ("Tender details", "Organisation", "Critical dates", ...). Shared by the tender page and the admin form's preview.
export default function TenderFacts({ groups }: { groups: FactGroup[] }) {
  return (
    <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
      {groups.map((g, i) => (
        <section key={g.title} className={i > 0 ? "border-t border-slate-100 pt-4" : ""}>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">{g.title}</h2>
          <dl className="mt-2 space-y-3 text-sm">
            {g.facts.map((f) => (
              <div key={f.label} className="flex justify-between gap-4">
                <dt className="text-slate-500">{f.label}</dt>
                <dd className={`text-right ${f.strong ? "font-semibold text-slate-900" : "text-slate-700"}`}>{f.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
