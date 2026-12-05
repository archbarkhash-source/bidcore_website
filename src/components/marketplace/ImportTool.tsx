"use client";

import { useState } from "react";
import { parseCsv, toCsv } from "@/lib/marketplace/csv";
import { inputClass } from "./ui";

const FIELDS: { key: string; label: string; required?: boolean; hints: string[] }[] = [
  { key: "name", label: "Company name", required: true, hints: ["name", "company", "companyname", "company name", "legal name"] },
  { key: "state", label: "State", required: true, hints: ["state", "region"] },
  { key: "type", label: "Company type", hints: ["type", "business type", "category"] },
  { key: "city", label: "City", hints: ["city", "town", "district"] },
  { key: "website", label: "Website", hints: ["website", "url", "web", "domain"] },
  { key: "email", label: "Company email", hints: ["email", "e-mail", "mail"] },
  { key: "phone", label: "Phone", hints: ["phone", "mobile", "tel", "contact"] },
  { key: "address", label: "Address", hints: ["address", "registered address"] },
  { key: "pinCode", label: "PIN code", hints: ["pin", "pincode", "postal", "zip"] },
  { key: "cin", label: "CIN", hints: ["cin"] },
  { key: "gstin", label: "GSTIN", hints: ["gstin", "gst"] },
  { key: "about", label: "Description", hints: ["about", "description", "profile"] },
  { key: "specializations", label: "Specialisations", hints: ["specialization", "specialisation", "services", "products"] },
];

interface Result { row: number; name: string; status: "ok" | "duplicate" | "error"; messages: string[] }
interface Report { results: Result[]; summary: { total: number; ok: number; duplicate: number; error: number; created: number } }

const MAX = 500;

export default function ImportTool() {
  const [filename, setFilename] = useState("");
  const [table, setTable] = useState<string[][] | null>(null);
  const [mapping, setMapping] = useState<Record<string, number>>({});
  const [sourceNote, setSourceNote] = useState("");
  const [attested, setAttested] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [committed, setCommitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function onFile(file: File | undefined) {
    setReport(null); setCommitted(false); setError("");
    if (!file) return;
    setFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const rows = parseCsv(String(reader.result));
      if (rows.length < 2) { setError("The file needs a header row and at least one data row."); setTable(null); return; }
      setTable(rows);
      const m: Record<string, number> = {};
      rows[0].forEach((h, i) => {
        const norm = h.trim().toLowerCase();
        const f = FIELDS.find((x) => m[x.key] === undefined && x.hints.includes(norm));
        if (f) m[f.key] = i;
      });
      setMapping(m);
    };
    reader.readAsText(file);
  }

  const dataRows = table ? table.slice(1) : [];
  const built = () => dataRows.slice(0, MAX).map((r) => Object.fromEntries(Object.entries(mapping).map(([k, i]) => [k, r[i] ?? ""])));

  async function run(dryRun: boolean) {
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/admin/marketplace/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: built(), dryRun, sourceNote, attested, filename }) });
      const json = await res.json();
      if (!res.ok) setError(json.error ?? "Failed.");
      else { setReport(json); setCommitted(!dryRun); }
    } catch { setError("Network problem."); }
    setBusy(false);
  }

  function downloadReport() {
    if (!report) return;
    const csv = toCsv([["row", "company", "status", "messages"], ...report.results.filter((r) => r.status !== "ok" || r.messages.length).map((r) => [r.row, r.name, r.status, r.messages.join(" | ")])]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `import-report-${filename || "file"}.csv`;
    a.click();
  }

  const missingRequired = FIELDS.filter((f) => f.required && mapping[f.key] === undefined);

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900">1. Choose a CSV file</h2>
        <input type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} className="mt-3 text-sm" aria-label="CSV file" />
        <p className="mt-2 text-xs text-slate-500">First row must be headers. Up to {MAX} rows per import, so split larger files. Imported companies are created unlisted, unclaimed and unverified.</p>
        {table && dataRows.length > MAX && <p className="mt-2 text-sm text-amber-700">This file has {dataRows.length} rows; only the first {MAX} will be used in this run.</p>}
      </section>

      {table && (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">2. Map columns</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FIELDS.map((f) => (
              <label key={f.key} className="block text-sm">
                <span className="text-slate-700">{f.label}{f.required && " *"}</span>
                <select className={`${inputClass} mt-1`} value={mapping[f.key] ?? ""} onChange={(e) => setMapping((m) => { const n = { ...m }; if (e.target.value === "") delete n[f.key]; else n[f.key] = Number(e.target.value); return n; })}>
                  <option value="">not in the file</option>
                  {table[0].map((h, i) => <option key={i} value={i}>{h || `(column ${i + 1})`}</option>)}
                </select>
              </label>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">Preview of first row: {JSON.stringify(Object.fromEntries(Object.entries(mapping).map(([k, i]) => [k, dataRows[0]?.[i] ?? ""])))}</p>
        </section>
      )}

      {table && (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">3. Source and permission</h2>
          <label className="mt-3 block text-sm">
            <span className="text-slate-700">Source of this data * (shown as attribution)</span>
            <input value={sourceNote} onChange={(e) => setSourceNote(e.target.value)} maxLength={300} placeholder="e.g. Bidcore customer list, consent obtained; or Ministry of Corporate Affairs open data, accessed 25 Oct 2026" className={`${inputClass} mt-1`} />
          </label>
          <label className="mt-3 flex items-start gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={attested} onChange={(e) => setAttested(e.target.checked)} className="mt-1" />
            <span>I confirm Bidcore is entitled to use and publish this company data (own records, licensed, or a source whose terms permit it), and that applicable data-protection requirements have been considered. Personal contact data is excluded.</span>
          </label>
          <div className="mt-4 flex flex-wrap gap-3">
            <button disabled={busy || missingRequired.length > 0} onClick={() => run(true)} className="rounded-full border border-slate-400 px-5 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50">Validate (nothing is saved)</button>
            <button disabled={busy || committed || !report || report.summary.ok === 0 || sourceNote.trim().length < 5 || !attested} onClick={() => run(false)} className="rounded-full bg-brand-accent px-5 py-2 text-sm font-semibold text-white hover:bg-brand-accent-light disabled:opacity-50">
              Import {report ? report.summary.ok : ""} valid rows
            </button>
          </div>
          {missingRequired.length > 0 && <p className="mt-2 text-xs text-red-600">Map: {missingRequired.map((f) => f.label).join(", ")}</p>}
        </section>
      )}

      {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}

      {report && (
        <section className="rounded-lg border border-slate-200 bg-white p-5" aria-live="polite">
          <h2 className="font-semibold text-slate-900">{committed ? "Import complete" : "Validation result"}</h2>
          <p className="mt-1 text-sm text-slate-700">
            {report.summary.total} rows · <strong>{report.summary.ok}</strong> {committed ? "valid" : "ready to import"} · <strong>{report.summary.duplicate}</strong> duplicates · <strong>{report.summary.error}</strong> errors
            {committed && <> · <strong>{report.summary.created}</strong> created</>}
          </p>
          <button onClick={downloadReport} className="mt-2 text-sm text-brand-accent underline">Download report (CSV)</button>
          <ul className="mt-3 max-h-80 space-y-1 overflow-auto text-xs">
            {report.results.filter((r) => r.status !== "ok" || r.messages.length).slice(0, 200).map((r) => (
              <li key={r.row} className={r.status === "error" ? "text-red-700" : r.status === "duplicate" ? "text-amber-700" : "text-slate-500"}>
                Row {r.row} {r.name && `(${r.name})`}: {r.status}: {r.messages.join(" ")}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
