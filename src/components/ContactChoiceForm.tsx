"use client";

import { useState } from "react";
import { showToast } from "@/components/Toaster";
import type { ContactChoice } from "@/lib/directory-core";

// The show / hide switches for the member's own contact person, phone and e-mail on My Company. Each change is saved at once.
export default function ContactChoiceForm({ person, phone, email, initial }: { person: string; phone: string | null; email: string; initial: ContactChoice }) {
  const [choice, setChoice] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function change(next: ContactChoice) {
    const before = choice;
    const failed = "Your choice could not be saved. Please try again.";
    setChoice(next);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/company-info", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
      if (res.ok) showToast("Contact choice saved.");
      else {
        setChoice(before);
        setError((await res.json().catch(() => ({}))).error ?? failed);
      }
    } catch {
      setChoice(before);
      setError(failed);
    } finally {
      setBusy(false);
    }
  }

  const rows = [
    { key: "showName" as const, label: "Show the contact person's name", value: person || "Not added yet" },
    { key: "showPhone" as const, label: "Show my phone number", value: phone },
    { key: "showEmail" as const, label: "Show my email address", value: email },
  ];

  return (
    <fieldset className="mt-4 rounded-lg border border-slate-200 bg-white p-6" disabled={busy}>
      <legend className="sr-only">Contact details on Bidcore</legend>
      <h2 className="text-sm font-semibold text-slate-900">Contact details on Bidcore</h2>
      <p className="mt-1 text-xs text-slate-500">
        In the directory, signed-in members see them in full and visitors only a blurred part. On tenders published under your company name, everyone sees them. Untick to hide.
      </p>
      <div className="mt-4 space-y-3">
        {rows.map((r) => (
          <label key={r.key} className="flex items-start gap-3 text-sm text-slate-800">
            <input type="checkbox" className="mt-1" checked={choice[r.key]} onChange={(e) => change({ ...choice, [r.key]: e.target.checked })} />
            <span>
              {r.label}
              <span className="block break-all text-xs text-slate-500">
                {r.value} · {choice[r.key] ? "shown" : "hidden"}
              </span>
            </span>
          </label>
        ))}
      </div>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </fieldset>
  );
}
