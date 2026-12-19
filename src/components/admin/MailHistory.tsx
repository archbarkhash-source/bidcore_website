"use client";

import { useCallback, useEffect, useState } from "react";

// Everything the admin has sent to or noted about one company: the profile and verification e-mails (what was written, to whom), and outreach made outside the website, which the
// admin notes here by hand so the history is complete. Talks only to /api/admin/mail.
interface Entry {
  id: string;
  at: string;
  kind: "completion" | "verification" | "outreach";
  channel: string | null;
  to: string | null;
  subject: string | null;
  body: string | null;
  via: string;
  by: string;
}
interface History {
  company: { id: number; name: string };
  entries: Entry[];
  earlier: { times: number; lastAt: string } | null;
}

const CHANNELS = ["WhatsApp", "LinkedIn", "Phone call", "E-mail sent outside the website", "In person", "Other"];
const field = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const WHAT: Record<Entry["kind"], string> = { completion: "Profile completion e-mail", verification: "Verification e-mail", outreach: "Outreach" };

export default function MailHistory({ id, onClose }: { id: number; onClose: () => void }) {
  const [h, setH] = useState<History | null>(null);
  const [failed, setFailed] = useState(false);
  const [channel, setChannel] = useState(CHANNELS[0]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(
    () =>
      fetch(`/api/admin/mail?history=${id}`, { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<History>) : Promise.reject()))
        .then((j) => {
          setH(j);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [id],
  );
  useEffect(() => {
    // fetched when the panel opens
    void load();
  }, [load]);

  async function record() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/mail", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "outreach_record", id, channel, note }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) setMsg({ ok: false, text: j.error ?? "That did not work." });
      else {
        setMsg({ ok: true, text: "Added to the history." });
        setNote("");
        await load();
      }
    } catch {
      setMsg({ ok: false, text: "That did not work. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 w-full rounded-lg border border-slate-300 bg-slate-50 p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-slate-900">Outreach history{h ? `: ${h.company.name}` : ""}</p>
        <button type="button" className={btn} onClick={onClose}>
          Close
        </button>
      </div>
      {failed && <p className="mt-2 text-sm text-red-700">The history could not be loaded.</p>}
      {!h && !failed && <p className="mt-2 text-sm text-slate-500">Loading...</p>}
      {h && (
        <>
          {h.entries.length === 0 && !h.earlier && <p className="mt-2 text-sm text-slate-600">Nothing has been sent to or noted about this company yet.</p>}
          <ol className="mt-3 space-y-2">
            {h.entries.map((e) => (
              <li key={e.id} className="rounded-md border border-slate-200 bg-white p-3 text-sm">
                <p className="flex flex-wrap items-baseline gap-x-2 text-slate-900">
                  <span className="font-medium">{e.kind === "outreach" ? `${WHAT[e.kind]}: ${e.channel}` : WHAT[e.kind]}</span>
                  <span className="text-xs text-slate-500">
                    {when(e.at)}
                    {e.to ? ` · to ${e.to}` : ""}
                    {e.via === "bulk" ? " · sent with a group" : ""}
                  </span>
                </p>
                {e.subject && <p className="text-xs text-slate-600">Subject: {e.subject}</p>}
                {e.body && (
                  e.kind === "outreach" ? (
                    <p className="mt-1 whitespace-pre-wrap text-slate-700">{e.body}</p>
                  ) : (
                    <details className="mt-1 text-xs text-slate-600">
                      <summary className="cursor-pointer font-medium text-slate-800">Read what was sent</summary>
                      <pre className="mt-1 whitespace-pre-wrap font-sans">{e.body}</pre>
                    </details>
                  )
                )}
              </li>
            ))}
          </ol>
          {h.earlier && (
            <p className="mt-2 text-xs text-slate-500">
              Also e-mailed {h.earlier.times} {h.earlier.times === 1 ? "time" : "times"} before this history was kept (last on {when(h.earlier.lastAt)}). The text of those e-mails was not saved.
            </p>
          )}
          <div className="mt-4 border-t border-slate-200 pt-3">
            <p className="text-xs font-semibold text-slate-800">Note an outreach you made yourself</p>
            <div className="mt-1 grid gap-2 sm:grid-cols-[14rem_1fr]">
              <label className="text-xs font-medium text-slate-700">
                How
                <select className={field} value={channel} onChange={(e) => setChannel(e.target.value)}>
                  {CHANNELS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-slate-700">
                What happened (optional)
                <input className={field} value={note} onChange={(e) => setNote(e.target.value)} maxLength={600} placeholder="Sent the free listing link; will fill in the profile this week" />
              </label>
            </div>
            <button type="button" className={btn + " mt-2"} disabled={busy} onClick={record}>
              {busy ? "Saving..." : "Add to history"}
            </button>
            {msg && (
              <span role="status" className={`ml-3 text-xs font-medium ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
                {msg.text}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
