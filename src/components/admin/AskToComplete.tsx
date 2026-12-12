"use client";

import { useState } from "react";

// A company's profile completion % with the button that e-mails the company a request to complete its profile (what is missing, and a link). Used on the admin company lists.
export default function AskToComplete({ id, percent, missing, hasEmail, onSent }: { id: number; percent?: number; missing?: string[]; hasEmail: boolean; onSent?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (percent === undefined) return null;

  async function ask() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/completion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request", ids: [id] }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string; sent?: unknown[]; skipped?: { why: string }[] };
      if (!r.ok) setMsg({ ok: false, text: j.error ?? "It could not be sent." });
      else if (j.sent?.length) {
        setMsg({ ok: true, text: "Request e-mailed." });
        onSent?.();
      } else setMsg({ ok: false, text: `Not sent: ${j.skipped?.[0]?.why ?? "unknown reason"}.` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
      <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completion">
        <div className={`h-full ${percent >= 70 ? "bg-emerald-500" : percent >= 40 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${percent}%` }} />
      </div>
      <span className="font-semibold text-slate-900">{percent}% complete</span>
      {percent < 100 && (
        <button type="button" disabled={busy || !hasEmail} title={hasEmail ? (missing ?? []).join(", ") : "No e-mail address on file"} onClick={ask} className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50">
          {busy ? "Sending..." : hasEmail ? "Request to complete profile" : "No e-mail on file"}
        </button>
      )}
      {msg && (
        <span role="status" className={msg.ok ? "text-emerald-700" : "text-red-700"}>
          {msg.text}
        </span>
      )}
    </div>
  );
}
