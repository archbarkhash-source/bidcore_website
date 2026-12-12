"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

// "Connect Tender Connect": the member types the code the installed program shows (its Connect to the website screen asks bidcore.in for it).
export default function LinkTenderConnect() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/tender-connect/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setError(j.error ?? "This could not be done right now.");
      else router.refresh();
    } catch {
      setError("This could not be done right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 flex flex-wrap items-end gap-3">
      <label className="block text-sm font-medium text-slate-700">
        Code from the program
        <input
          className="mt-1 block w-44 rounded-md border border-slate-300 px-3 py-2 font-mono text-base uppercase tracking-widest outline-none focus:border-slate-700"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="ABCD-2345"
          maxLength={9}
          autoComplete="off"
          aria-invalid={!!error}
        />
      </label>
      <button disabled={busy || code.replace(/[\s-]/g, "").length < 8} className="rounded-full bg-brand-accent px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light disabled:opacity-60">
        {busy ? "Connecting…" : "Connect"}
      </button>
      {error && <p role="alert" className="w-full text-sm text-red-700">{error}</p>}
    </form>
  );
}
