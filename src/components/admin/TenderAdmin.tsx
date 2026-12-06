"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

// The owner's tender list on www.bidcore.in: add, edit and delete the tenders typed here; withdraw / restore any tender. Talks only to /api/admin/tenders.
interface Tender {
  id: number;
  slug: string;
  title: string;
  reference_no: string | null;
  organization: string | null;
  category: string | null;
  state: string | null;
  city: string | null;
  value_inr: number | null;
  summary: string | null;
  closing_date: string | null;
  published_at: string | null;
  status: "published" | "withdrawn";
  origin: "admin" | "software";
  actions: string[];
  detail: { official_url?: string; eligibility?: string; clarification_deadline?: string; site_visit_date?: string; online_bid_date?: string; offline_bid_date?: string; bid_security?: string; required_documents?: string[] };
}
interface AuditRow {
  id: number;
  at: string;
  admin_id: string;
  action: string;
  tender_id: number | null;
}

const EMPTY = { title: "", reference_no: "", organization: "", category: "", state: "", city: "", value_inr: "", closing_date: "", published_date: "", clarification_deadline: "", site_visit_date: "", online_bid_date: "", offline_bid_date: "", bid_security: "", official_url: "", summary: "", eligibility: "", required_documents: "" };
type Form = typeof EMPTY;

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";

const fetchAll = () => fetch("/api/admin/tenders", { cache: "no-store" }).then((r) => { if (!r.ok) throw new Error("not ok"); return r.json() as Promise<{ tenders: Tender[]; audit: AuditRow[] }>; });

export default function TenderAdmin() {
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [form, setForm] = useState<Form>(EMPTY);
  const [editing, setEditing] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; field?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const load = useCallback(() => fetchAll().then((j) => { setTenders(j.tenders); setAudit(j.audit); setState("ready"); }).catch(() => setState("error")), []);
  useEffect(() => {
    fetchAll()
      .then((j) => { setTenders(j.tenders); setAudit(j.audit); setState("ready"); })
      .catch(() => setState("error"));
  }, []);

  // The toast goes away by itself (a failure stays a little longer).
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), msg.ok ? 4000 : 8000);
    return () => clearTimeout(t);
  }, [msg]);

  async function send(body: Record<string, unknown>, done: string): Promise<boolean> {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/tenders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg({ ok: false, text: j.error ?? "That did not work.", field: j.field });
        return false;
      }
      setMsg({ ok: true, text: done });
      await load();
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const ok = await send({ action: editing ? "update" : "create", id: editing, ...form }, editing ? "Tender updated." : "Tender added. It shows on the public tender pages within a minute.");
    if (ok) {
      setForm(EMPTY);
      setEditing(null);
    }
  }

  function edit(t: Tender) {
    setEditing(t.id);
    setForm({
      title: t.title,
      reference_no: t.reference_no ?? "",
      organization: t.organization ?? "",
      category: t.category ?? "",
      state: t.state ?? "",
      city: t.city ?? "",
      value_inr: t.value_inr != null ? String(t.value_inr) : "",
      closing_date: t.closing_date ?? "",
      published_date: t.published_at ? t.published_at.slice(0, 10) : "",
      clarification_deadline: t.detail.clarification_deadline ?? "",
      site_visit_date: t.detail.site_visit_date ?? "",
      online_bid_date: t.detail.online_bid_date ?? "",
      offline_bid_date: t.detail.offline_bid_date ?? "",
      bid_security: t.detail.bid_security ?? "",
      official_url: t.detail.official_url ?? "",
      summary: t.summary ?? "",
      eligibility: t.detail.eligibility ?? "",
      required_documents: (t.detail.required_documents ?? []).join("\n"),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const bad = (f: string) => (msg && !msg.ok && msg.field === f ? " border-red-400" : "");

  return (
    <div className="mt-6 space-y-8">
      {msg && (
        // A toast fixed to the screen, so the result of Withdraw / Restore / Delete is seen wherever the list is scrolled to.
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 right-6 z-50 flex max-w-sm items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg ${msg.ok ? "border-green-200 bg-green-50 text-green-900" : "border-red-200 bg-red-50 text-red-900"}`}
        >
          <span className="flex-1">{msg.text}</span>
          <button type="button" aria-label="Dismiss" className="text-base leading-none opacity-60 hover:opacity-100" onClick={() => setMsg(null)}>
            ×
          </button>
        </div>
      )}

      <form onSubmit={submit} className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">{editing ? "Edit tender" : "Add a tender"}</h2>
        {tenders.find((t) => t.id === editing)?.origin === "software" && (
          <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
            This tender was published from the BidcoreAI software. Your changes show on the website now, but if the tender is published again from the software, the software&apos;s version replaces them.
          </p>
        )}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Title *
            <input className={input + bad("title")} value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={300} required />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Reference number
            <input className={input} value={form.reference_no} onChange={(e) => set("reference_no", e.target.value)} maxLength={120} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Organisation
            <input className={input} value={form.organization} onChange={(e) => set("organization", e.target.value)} maxLength={200} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Category
            <input className={input} value={form.category} onChange={(e) => set("category", e.target.value)} maxLength={100} placeholder="Roads & Highways" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Closing date
            <input className={input + bad("closing_date")} type="date" value={form.closing_date} onChange={(e) => set("closing_date", e.target.value)} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Proposal published date <span className="font-normal text-slate-400">(date on the notice; empty = today)</span>
            <input className={input + bad("published_date")} type="date" value={form.published_date} onChange={(e) => set("published_date", e.target.value)} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            RFI / clarification due date
            <input className={input + bad("clarification_deadline")} type="date" value={form.clarification_deadline} onChange={(e) => set("clarification_deadline", e.target.value)} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Site visit date
            <input className={input + bad("site_visit_date")} type="date" value={form.site_visit_date} onChange={(e) => set("site_visit_date", e.target.value)} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Online bid submission date
            <input className={input + bad("online_bid_date")} type="date" value={form.online_bid_date} onChange={(e) => set("online_bid_date", e.target.value)} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Offline bid submission date <span className="font-normal text-slate-400">(physical documents)</span>
            <input className={input + bad("offline_bid_date")} type="date" value={form.offline_bid_date} onChange={(e) => set("offline_bid_date", e.target.value)} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Bid security <span className="font-normal text-slate-400">(as the notice states it)</span>
            <input className={input} value={form.bid_security} onChange={(e) => set("bid_security", e.target.value)} maxLength={300} placeholder="Original Bank Guarantee against Bid Security" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            State
            <input className={input} value={form.state} onChange={(e) => set("state", e.target.value)} maxLength={100} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            City
            <input className={input} value={form.city} onChange={(e) => set("city", e.target.value)} maxLength={120} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Estimated value (rupees)
            <input className={input + bad("value_inr")} inputMode="numeric" value={form.value_inr} onChange={(e) => set("value_inr", e.target.value)} placeholder="12500000" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Official notice (web address)
            <input className={input + bad("official_url")} value={form.official_url} onChange={(e) => set("official_url", e.target.value)} placeholder="https://" maxLength={500} />
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Summary
            <textarea className={input} rows={3} value={form.summary} onChange={(e) => set("summary", e.target.value)} maxLength={8000} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Eligibility
            <textarea className={input} rows={3} value={form.eligibility} onChange={(e) => set("eligibility", e.target.value)} maxLength={4000} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Documents to submit <span className="font-normal text-slate-400">(one per line)</span>
            <textarea className={input} rows={3} value={form.required_documents} onChange={(e) => set("required_documents", e.target.value)} />
          </label>
        </div>
        <div className="mt-4 flex gap-2">
          <button type="submit" disabled={busy} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {editing ? "Save changes" : "Add tender"}
          </button>
          {editing && (
            <button type="button" className={btn} onClick={() => { setEditing(null); setForm(EMPTY); setMsg(null); }}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <section>
        <h2 className="text-base font-semibold text-slate-900">Tenders</h2>
        {state === "loading" && <p className="mt-2 text-sm text-slate-500">Loading…</p>}
        {state === "error" && <p className="mt-2 text-sm text-red-700">The list could not be loaded. Try again shortly.</p>}
        {state === "ready" && tenders.length === 0 && <p className="mt-2 text-sm text-slate-500">No tenders yet.</p>}
        {tenders.length > 0 && (
          <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Title</th>
                  <th className="px-3 py-2">Closing</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Added from</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {tenders.map((t) => (
                  <tr key={t.id} className="border-t border-slate-100 align-top">
                    <td className="px-3 py-2">
                      <a className="font-medium text-slate-900 underline-offset-2 hover:underline" href={`/tenders/${t.slug}`} target="_blank" rel="noreferrer">{t.title}</a>
                      <div className="text-xs text-slate-500">{[t.organization, [t.city, t.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">{t.closing_date ?? "-"}</td>
                    <td className="px-3 py-2">{t.status === "published" ? "Public" : "Withdrawn"}</td>
                    <td className="px-3 py-2">{t.origin === "admin" ? "This page" : "BidcoreAI software"}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1.5">
                        {t.actions.includes("update") && <button className={btn} disabled={busy} onClick={() => edit(t)}>Edit</button>}
                        {t.status === "published" ? (
                          <button className={btn} disabled={busy} onClick={() => send({ action: "withdraw", id: t.id }, "Withdrawn from the public pages.")}>Withdraw</button>
                        ) : (
                          <button className={btn} disabled={busy} onClick={() => send({ action: "restore", id: t.id }, "Shown on the public pages again.")}>Restore</button>
                        )}
                        {t.actions.includes("delete") &&
                          (confirmDelete === t.id ? (
                            <button className={btn + " border-red-400 text-red-700"} disabled={busy} onClick={() => { setConfirmDelete(null); void send({ action: "delete", id: t.id }, "Tender deleted."); }}>
                              Confirm delete
                            </button>
                          ) : (
                            <button className={btn} disabled={busy} onClick={() => setConfirmDelete(t.id)}>Delete</button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {audit.length > 0 && (
        <section>
          <h2 className="text-base font-semibold text-slate-900">Recent changes</h2>
          <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-sm">
            {audit.slice(0, 15).map((a) => (
              <li key={a.id} className="flex justify-between px-3 py-2">
                <span>{a.action} {a.tender_id ? `(tender ${a.tender_id})` : ""}</span>
                <span className="text-slate-500">{a.admin_id} · {new Date(a.at).toLocaleString("en-IN")}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
