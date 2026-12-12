"use client";

import { useState } from "react";

// A company's profile completion % with the button that e-mails the company a request to complete its profile (what is missing, and a link). Used on the admin company lists.
export interface ProfileTip {
  key: string;
  label: string;
  tip: string;
  gain: number;
}

const GAP_DAYS = 7; // the server does not e-mail the same company again within this many days
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export default function AskToComplete({ id, percent, tips, hasEmail, askedAt, onSent }: { id: number; percent?: number; tips?: ProfileTip[]; hasEmail: boolean; askedAt?: string | null; onSent?: () => void }) {
  const [sentAt, setSentAt] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const [showTips, setShowTips] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (percent === undefined) return null;
  const last = sentAt ?? askedAt ?? null;
  const recent = sentAt !== null || (last !== null && now - new Date(last).getTime() < GAP_DAYS * 24 * 60 * 60 * 1000);

  async function ask() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/completion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request", ids: [id] }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string; sent?: unknown[]; skipped?: { why: string }[] };
      if (!r.ok) setMsg({ ok: false, text: j.error ?? "It could not be sent." });
      else if (j.sent?.length) {
        setSentAt(new Date().toISOString());
        setMsg({ ok: true, text: "E-mail sent. The company has been asked to complete its profile." });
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
        <button
          type="button"
          disabled={busy || !hasEmail || recent}
          title={!hasEmail ? "No e-mail address on file" : recent ? `E-mailed on ${day(last as string)}. A company is not asked again for ${GAP_DAYS} days.` : "E-mails the company what to improve"}
          onClick={ask}
          className={recent ? "rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800" : "rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"}
        >
          {busy ? "Sending..." : !hasEmail ? "No e-mail on file" : recent ? `E-mail sent ${day(last as string)}` : last ? "Request again" : "Request to complete profile"}
        </button>
      )}
      {percent < 100 && tips && tips.length > 0 && (
        <button type="button" aria-expanded={showTips} onClick={() => setShowTips((v) => !v)} className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-800 hover:bg-slate-50">
          {showTips ? "Hide suggestions" : `How to improve (${tips.length})`}
        </button>
      )}
      {msg && (
        <span role="status" className={`rounded-md px-2 py-1 font-medium ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
          {msg.text}
        </span>
      )}
      {showTips && tips && (
        <ol className="mt-1 w-full list-decimal space-y-1 rounded-md bg-slate-50 p-3 pl-7 text-slate-700">
          {tips.map((t) => (
            <li key={t.key}>
              {t.tip} <span className="font-semibold text-emerald-700">+{t.gain}%</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
