"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Buttons on the Tender Connect workspace: start the company account on the web, or make a code to type into an installed program.
export default function WorkspaceConnect({ mode, label }: { mode: "start" | "code"; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState<{ code: string; expiresAt: string } | null>(null);

  async function run() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/tender-connect/account", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: mode }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setError(j.error ?? "This could not be done right now.");
      else if (mode === "code") setCode({ code: j.code, expiresAt: j.expiresAt });
      else router.refresh();
    } catch {
      setError("This could not be done right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" onClick={run} disabled={busy} className="rounded-full bg-brand-accent px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light disabled:opacity-60">
        {busy ? "Please wait…" : label}
      </button>
      {code && (
        <div role="status" className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <p className="font-mono text-2xl font-bold tracking-widest text-slate-900">{code.code}</p>
          <p className="mt-1 text-sm text-slate-600">
            Type this in the installed Tender Connect (<strong>Connect to the website</strong>, then <strong>Enter a code</strong>). It works once and stops working at{" "}
            {new Date(code.expiresAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}.
          </p>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
