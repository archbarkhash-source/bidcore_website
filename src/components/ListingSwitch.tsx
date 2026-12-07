"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { showToast } from "@/components/Toaster";

// "Show my company in public search" on My Company. It reflects what the website really holds: ticked only when the company is published.
export default function ListingSwitch({ published }: { published: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function change(listed: boolean) {
    const failed = "This could not be changed. Please try again.";
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/company-info", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listed }) });
      if (!res.ok) {
        setError((await res.json().catch(() => ({}))).error ?? failed);
        return;
      }
      showToast(listed ? "Your company is now in public search." : "Your company is hidden from public search.");
      router.refresh();
    } catch {
      setError(failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 rounded-md bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-slate-800">
          Show my company in public search
          <span className="block text-xs font-normal text-slate-500">
            {busy ? "Saving…" : published ? "On: anyone can find it under Find Contractors." : "Off: nobody can find it yet."}
          </span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={published}
          aria-label="Show my company in public search"
          disabled={busy}
          onClick={() => change(!published)}
          className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-60 ${published ? "bg-emerald-600" : "bg-slate-300"}`}
        >
          <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${published ? "translate-x-5" : ""}`} />
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
