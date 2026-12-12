"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

const input = "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-accent focus:outline-none";

export default function NewTenderForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const due = v("dueAt");
    setError("");
    setBusy(true);
    try {
      const r = await fetch("/api/workspace/tenders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: v("title"), projectName: v("projectName"), trade: v("trade"), location: v("location"), description: v("description"), dueAt: due ? new Date(due).toISOString() : "" }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(j.error ?? "The tender could not be created. Please try again.");
        return;
      }
      router.push(`/workspace/tenders/${j.id}`);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-lg border border-slate-200 bg-white p-6">
      <label className="block text-sm font-medium text-slate-800">
        Tender title *
        <input name="title" required maxLength={300} className={input} placeholder="e.g. Waterproofing of podium slab, Tower B" />
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-800">
          Project
          <input name="projectName" maxLength={300} className={input} placeholder="Project name" />
        </label>
        <label className="block text-sm font-medium text-slate-800">
          Trade or package
          <input name="trade" maxLength={150} className={input} placeholder="e.g. Waterproofing, MEP, Civil" />
        </label>
        <label className="block text-sm font-medium text-slate-800">
          Location
          <input name="location" maxLength={300} className={input} placeholder="City, State" />
        </label>
        <label className="block text-sm font-medium text-slate-800">
          Last date and time to quote
          <input name="dueAt" type="datetime-local" className={input} />
        </label>
      </div>
      <label className="block text-sm font-medium text-slate-800">
        Scope of work
        <textarea name="description" rows={6} maxLength={8000} className={input} placeholder="What is to be done, quantities, specifications, how contractors should quote..." />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={busy} className="rounded-full bg-brand-accent px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light disabled:opacity-60">
        {busy ? "Creating..." : "Create tender and choose contractors"}
      </button>
    </form>
  );
}
