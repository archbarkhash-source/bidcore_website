"use client";

import { useEffect, useState } from "react";

// The e-mail to one company, filled in with the standard text for that company and open for the admin to change (address, subject and text) before it is sent. It can be sent
// again at any time. Talks only to /api/admin/mail.
export type MailKind = "completion" | "verification";

interface Preview {
  company: { id: number; name: string; member: boolean; percent: number };
  to: string;
  subject: string;
  body: string;
  custom: boolean;
  lastSentAt: string | null;
}

const field = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const day = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const KIND_LABEL: Record<MailKind, string> = { completion: "Profile completion e-mail", verification: "Verification e-mail" };

export default function MailComposer({ id, kind, onClose, onSent }: { id: number; kind: MailKind; onClose: () => void; onSent?: () => void }) {
  const [p, setP] = useState<Preview | null>(null);
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function call(payload: Record<string, unknown>): Promise<Record<string, unknown> | null> {
    try {
      const r = await fetch("/api/admin/mail", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const j = (await r.json().catch(() => ({}))) as Record<string, unknown> & { error?: string };
      if (!r.ok) {
        setMsg({ ok: false, text: j.error ?? "That did not work." });
        return null;
      }
      return j;
    } catch {
      setMsg({ ok: false, text: "That did not work. Check your connection and try again." });
      return null;
    }
  }

  async function fill() {
    setBusy(true);
    setMsg(null);
    const j = (await call({ action: "preview", kind, id })) as unknown as Preview | null;
    setBusy(false);
    if (!j) return;
    setP(j);
    setTo(j.to);
    setSubject(j.subject);
    setBody(j.body);
  }
  useEffect(() => {
    // fetched once when the form opens: the standard e-mail for this company
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, kind]);

  async function send() {
    setBusy(true);
    setMsg(null);
    const j = (await call({ action: "send", kind, id, to, subject, body })) as { to: string } | null;
    setBusy(false);
    if (!j) return;
    setSentTo(j.to);
    setMsg({ ok: true, text: `E-mail sent to ${j.to}. It is in this company's history.` });
    onSent?.();
  }

  return (
    <div className="mt-2 w-full rounded-lg border border-slate-300 bg-slate-50 p-4" role="group" aria-label={`${KIND_LABEL[kind]} to ${p?.company.name ?? "the company"}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {KIND_LABEL[kind]}
            {p ? `: ${p.company.name}` : ""}
          </p>
          {p && (
            <p className="text-xs text-slate-500">
              {p.custom ? "Your own standard text" : "Bidcore's standard text"} · profile {p.company.percent}% complete
              {p.lastSentAt && kind === "completion" ? ` · last asked ${day(p.lastSentAt)}` : ""}
            </p>
          )}
        </div>
        <button type="button" className={btn} onClick={onClose}>
          {sentTo ? "Close" : "Cancel"}
        </button>
      </div>
      {!p && busy && <p className="mt-2 text-sm text-slate-500">Getting the e-mail ready...</p>}
      {p && (
        <div className="mt-3 space-y-3">
          <label className="block text-xs font-medium text-slate-700">
            To
            <input type="email" className={field} value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@company.com" maxLength={200} autoComplete="off" />
          </label>
          {!to.trim() && <p className="text-xs text-amber-800">This company has no e-mail address on file. Type the address you want to write to.</p>}
          <label className="block text-xs font-medium text-slate-700">
            Subject
            <input className={field} value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} />
          </label>
          <label className="block text-xs font-medium text-slate-700">
            E-mail text
            <textarea className={field + " font-mono"} rows={14} value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} />
          </label>
          <p className="text-xs text-slate-500">A line to stop further e-mails like this is added at the end automatically. A person who already asked for no more e-mails is not written to.</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50" disabled={busy || !to.trim() || !subject.trim() || body.trim().length < 20} onClick={send}>
              {busy ? "Sending..." : sentTo ? "Send again" : "Send e-mail"}
            </button>
            <button type="button" className={btn} disabled={busy} onClick={fill} title="Throws away your changes and fills the standard text in again">
              Start again from the standard text
            </button>
          </div>
        </div>
      )}
      {msg && (
        <p role="status" className={`mt-2 text-sm font-medium ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
