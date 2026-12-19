"use client";

import { useEffect, useState } from "react";
import { KIND_LABEL, type MailKind } from "@/components/admin/MailComposer";

// Edits the standard e-mail that every company of one kind starts from (profile completion, or verification), and keeps it for next time. {words} in curly brackets are filled in
// for each company when the e-mail is made. Talks only to /api/admin/mail.
interface Template {
  subject: string;
  body: string;
  custom: boolean;
  updatedAt: string | null;
}

const field = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";

export default function StandardMail({ kind }: { kind: MailKind }) {
  const [open, setOpen] = useState(false);
  const [t, setT] = useState<Template | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [help, setHelp] = useState<{ token: string; meaning: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open || t) return;
    fetch("/api/admin/mail?templates=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: { templates: Record<MailKind, Template>; placeholders: { token: string; meaning: string }[] }) => {
        setT(j.templates[kind]);
        setSubject(j.templates[kind].subject);
        setBody(j.templates[kind].body);
        setHelp(j.placeholders);
      })
      .catch(() => setMsg({ ok: false, text: "The standard e-mail could not be loaded." }));
  }, [open, t, kind]);

  async function act(payload: Record<string, unknown>, done: string) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/mail", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, ...payload }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string; template?: Template };
      if (!r.ok || !j.template) {
        setMsg({ ok: false, text: j.error ?? "That did not work." });
        return;
      }
      setT(j.template);
      setSubject(j.template.subject);
      setBody(j.template.body);
      setMsg({ ok: true, text: done });
    } catch {
      setMsg({ ok: false, text: "That did not work. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <button type="button" aria-expanded={open} className="text-sm font-medium text-slate-900 underline-offset-2 hover:underline" onClick={() => setOpen((v) => !v)}>
        {open ? "Hide" : "Change"} the standard {KIND_LABEL[kind].toLowerCase()}
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          {!t && !msg && <p className="text-sm text-slate-500">Loading...</p>}
          {t && (
            <>
              <p className="text-xs text-slate-500">
                {t.custom ? "This is your own text. " : "This is Bidcore's text. "}
                What you save here is the starting text of every e-mail of this kind, for every company, until you change it again. You can still change the text of one e-mail before sending it.
              </p>
              <label className="block text-xs font-medium text-slate-700">
                Subject
                <input className={field} value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Text
                <textarea className={field + " font-mono"} rows={14} value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} />
              </label>
              <p className="text-xs text-slate-600">
                Words filled in for each company:{" "}
                {help.map((h, i) => (
                  <span key={h.token}>
                    {i > 0 && " · "}
                    <code className="rounded bg-slate-100 px-1">{h.token}</code> {h.meaning}
                  </span>
                ))}
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="rounded-full bg-slate-900 px-4 py-1.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50" disabled={busy || !subject.trim() || body.trim().length < 20} onClick={() => act({ action: "template_save", subject, body }, "Saved. New e-mails of this kind start from this text.")}>
                  Save as the standard
                </button>
                <button type="button" className={btn} disabled={busy || !t.custom} onClick={() => act({ action: "template_reset" }, "Back to Bidcore's standard text.")}>
                  Go back to Bidcore&apos;s text
                </button>
              </div>
            </>
          )}
          {msg && (
            <p role="status" className={`text-sm font-medium ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
              {msg.text}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
