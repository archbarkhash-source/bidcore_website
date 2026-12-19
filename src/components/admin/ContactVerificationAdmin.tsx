"use client";

import { useCallback, useEffect, useState } from "react";

// The admin's contact-verification screen: what is switched on, today's and this month's usage against the free limits, the mobile numbers waiting for a manual check, and the latest
// activity. Talks only to /api/admin/pocs.
interface Usage {
  enabled: { verification: boolean; whatsapp: boolean; emailProvider: string };
  emailCap: number;
  today: Record<string, number>;
  month: Record<string, number>;
  pending: number;
  recent: { at: string; actor: string; action: string; company: string | null }[];
}
interface Req {
  id: number;
  company: string;
  person: string;
  mobile: string;
  asked: string;
}

const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const LABELS: [string, string][] = [
  ["email_sent", "Verification e-mails sent"],
  ["email_verified", "E-mails verified"],
  ["mobile_code", "WhatsApp codes issued"],
  ["mobile_verified", "Mobiles verified on WhatsApp"],
  ["mobile_wrong_sender", "WhatsApp messages from a wrong number"],
  ["manual_requested", "Manual checks asked for"],
  ["manual_approved", "Mobiles verified by hand"],
];
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function ContactVerificationAdmin() {
  const [data, setData] = useState<{ queue: Req[]; usage: Usage } | null>(null);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      fetch("/api/admin/pocs?queue=1", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((j) => {
          setData(j);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [],
  );
  useEffect(() => {
    // fetched when the screen opens
    void load();
  }, [load]);

  async function resolve(id: number, approve: boolean) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/pocs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "resolve", request: id, approve, note: note[id] ?? "" }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      setMsg(r.ok ? { ok: true, text: approve ? "Marked verified. It is recorded as a manual check by you." : "Request closed without verifying." } : { ok: false, text: j.error ?? "That did not work." });
      if (r.ok) await load();
    } finally {
      setBusy(false);
    }
  }

  if (failed) return <p className="mt-4 text-sm text-red-700">The figures could not be loaded. Check that you are signed in and try again.</p>;
  if (!data) return <p className="mt-4 text-sm text-slate-500">Loading...</p>;
  const u = data.usage;
  const flag = (on: boolean, label: string) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${on ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{label}: {on ? "on" : "off"}</span>;
  const sent = u.today.email_sent ?? 0;

  return (
    <div className="mt-4 space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">What is switched on</h2>
        <p className="mt-2 flex flex-wrap items-center gap-2">
          {flag(u.enabled.verification, "Contact verification")}
          {flag(u.enabled.whatsapp, "WhatsApp check")}
          <span className="text-sm text-slate-600">E-mail is sent through: {u.enabled.emailProvider}</span>
        </p>
        <p className="mt-2 text-xs text-slate-500">The switches are settings on the host (CONTACT_VERIFICATION, VERIFY_WHATSAPP_ENABLED). Nothing is switched on from this page and no paid service is used.</p>
      </section>

      <section aria-label="Usage" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">E-mails today, against the limit</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {sent} <span className="text-base font-normal text-slate-500">of {u.emailCap}</span>
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full ${sent / u.emailCap > 0.8 ? "bg-red-500" : "bg-emerald-500"}`} style={{ width: `${Math.min(100, (sent / u.emailCap) * 100)}%` }} />
          </div>
        </div>
        {LABELS.map(([k, label]) => (
          <div key={k} className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{u.today[k] ?? 0}</p>
            <p className="text-xs text-slate-500">today · {u.month[k] ?? 0} this month</p>
          </div>
        ))}
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">Mobile numbers waiting for a check ({data.queue.length})</h2>
        <p className="mt-1 text-xs text-slate-500">Phone the number, confirm it is the person named, then mark it verified. It is recorded with your name as a manual check. Nothing is approved automatically.</p>
        {msg && <p role="status" className={`mt-2 text-sm font-medium ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.text}</p>}
        {data.queue.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">Nothing is waiting.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {data.queue.map((r) => (
              <li key={r.id} className="rounded-md border border-slate-200 p-3 text-sm">
                <p className="font-medium text-slate-900">
                  {r.person} · {r.company}
                </p>
                <p className="text-slate-700">
                  <a href={`tel:+${r.mobile.replace(/\D/g, "")}`} className="font-mono underline">{r.mobile}</a> <span className="text-xs text-slate-500">asked {when(r.asked)}</span>
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input aria-label="Note" className="min-w-[14rem] flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm" maxLength={300} placeholder="Note, for example: called on 20 Dec, confirmed" value={note[r.id] ?? ""} onChange={(e) => setNote({ ...note, [r.id]: e.target.value })} />
                  <button type="button" className={btn + " border-emerald-500 text-emerald-800"} disabled={busy} onClick={() => resolve(r.id, true)}>
                    I called: mark verified
                  </button>
                  <button type="button" className={btn} disabled={busy} onClick={() => resolve(r.id, false)}>
                    Close without verifying
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">Latest activity</h2>
        {u.recent.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No activity yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100 text-sm">
            {u.recent.map((a, i) => (
              <li key={i} className="flex flex-wrap gap-x-3 py-1.5 text-slate-700">
                <span className="text-xs text-slate-500">{when(a.at)}</span>
                <span className="font-medium">{a.action.replace(/_/g, " ")}</span>
                <span className="text-xs text-slate-500">{a.actor}{a.company ? ` · ${a.company}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
