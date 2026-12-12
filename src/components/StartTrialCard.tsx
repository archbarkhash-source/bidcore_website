"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { notifySessionChange } from "@/lib/use-session";

// For a member who is already signed in: no sign-up form, just the button that starts the Tender Connect free trial on their account, then on to the workspace.
export default function StartTrialCard({ next }: { next: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/tender-trial", { method: "POST" });
      if (!res.ok) throw new Error();
      notifySessionChange();
      router.push(next);
    } catch {
      setError("Could not start your trial. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div>
      <button onClick={start} disabled={busy} className="rounded-md bg-brand-accent px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
        {busy ? "Starting..." : "Start free trial"}
      </button>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  );
}
