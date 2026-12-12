"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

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
  detail: { official_url?: string; eligibility?: string; issuer_published_date?: string; clarification_deadline?: string; site_visit_date?: string; online_bid_date?: string; offline_bid_date?: string; opening_time?: string; closing_time?: string; etender_url?: string; bid_security?: string; required_documents?: string[]; tender_type?: string; contact_name?: string; contact_designation?: string; contact_email?: string; contact_phone?: string };
}
interface AuditRow {
  id: number;
  at: string;
  admin_id: string;
  action: string;
  tender_id: number | null;
}

const EMPTY = { title: "", reference_no: "", organization: "", category: "", tender_type: "", state: "", city: "", value_inr: "", closing_date: "", published_date: "", issuer_published_date: "", clarification_deadline: "", site_visit_date: "", online_bid_date: "", offline_bid_date: "", opening_time: "", closing_time: "", etender_url: "", bid_security: "", official_url: "", summary: "", eligibility: "", required_documents: "", contact_name: "", contact_designation: "", contact_email: "", contact_phone: "" };
type Form = typeof EMPTY;

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";

/** The estimated value as the Indian reader writes it: the rupee sign and lakh / crore commas (2,88,119). The form keeps only the digits; the commas and the sign are for the eye. */
function rupeesShown(raw: string): string {
  if (!raw) return "";
  const [whole, frac] = raw.split(".");
  const grouped = whole ? Number(whole).toLocaleString("en-IN", { maximumFractionDigits: 0 }) : "0";
  return `₹ ${grouped}${frac !== undefined ? `.${frac}` : ""}`;
}

/**
 * One box for a date and a time: the date, then hour : minute, always 24-hour (00:00 - 23:59; the browser's own time box shows AM / PM on many computers).
 * The box has one border, so it reads as a single field; an empty hour = no time.
 */
function DateTimeField({ date, time, onDate, onTime, label, dateInvalid, timeInvalid }: { date: string; time: string; onDate: (v: string) => void; onTime: (v: string) => void; label: string; dateInvalid: boolean; timeInvalid: boolean }) {
  const bare = "bg-transparent py-2 text-sm text-slate-900 outline-none";
  return (
    <div className={`mt-1 flex items-center rounded-md border bg-white px-3 focus-within:border-slate-700 ${dateInvalid || timeInvalid ? "border-red-400" : "border-slate-300"}`}>
      <input className={`${bare} min-w-0 flex-1`} type="date" aria-label={`${label} date`} value={date} onChange={(e) => onDate(e.target.value)} />
      <span className="mx-2 h-5 w-px bg-slate-300" aria-hidden />
      <select className={`${bare} w-14 cursor-pointer`} aria-label={`${label} hour`} value={time.slice(0, 2)} onChange={(e) => onTime(e.target.value ? `${e.target.value}:${time.slice(3, 5) || "00"}` : "")}>
        <option value="">hh</option>
        {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0")).map((h) => (
          <option key={h} value={h}>{h}</option>
        ))}
      </select>
      <span className="text-slate-500" aria-hidden>:</span>
      <select className={`${bare} w-14 cursor-pointer disabled:cursor-default disabled:text-slate-400`} aria-label={`${label} minute`} disabled={!time} value={time.slice(3, 5)} onChange={(e) => onTime(`${time.slice(0, 2)}:${e.target.value}`)}>
        {!time && <option value="">mm</option>}
        {Array.from({ length: 60 }, (_, m) => String(m).padStart(2, "0")).map((m) => (
          <option key={m} value={m}>{m}</option>
        ))}
      </select>
    </div>
  );
}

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
  // Filters of the list below (applied on this page, to the tenders already loaded).
  const [search, setSearch] = useState("");
  const [fCategory, setFCategory] = useState("");
  const [fOrganization, setFOrganization] = useState("");

  const categoryOptions = useMemo(() => [...new Set(tenders.map((t) => t.category).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b)), [tenders]);
  const organizationOptions = useMemo(() => [...new Set(tenders.map((t) => t.organization).filter((o): o is string => !!o))].sort((a, b) => a.localeCompare(b)), [tenders]);
  const shown = useMemo(() => {
    const terms = search.toLowerCase().split(/\s+/).filter(Boolean);
    return tenders.filter((t) => {
      if (fCategory && t.category !== fCategory) return false;
      if (fOrganization && t.organization !== fOrganization) return false;
      if (!terms.length) return true;
      const hay = [t.title, t.reference_no, t.organization, t.category, t.city, t.state, t.summary].filter(Boolean).join(" ").toLowerCase();
      return terms.every((w) => hay.includes(w));
    });
  }, [tenders, search, fCategory, fOrganization]);
  const filtering = !!(search.trim() || fCategory || fOrganization);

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
      tender_type: t.detail.tender_type ?? "",
      state: t.state ?? "",
      city: t.city ?? "",
      value_inr: t.value_inr != null ? String(t.value_inr) : "",
      closing_date: t.closing_date ?? "",
      published_date: t.published_at ? t.published_at.slice(0, 10) : "",
      issuer_published_date: t.detail.issuer_published_date ?? "",
      clarification_deadline: t.detail.clarification_deadline ?? "",
      site_visit_date: t.detail.site_visit_date ?? "",
      online_bid_date: t.detail.online_bid_date ?? "",
      offline_bid_date: t.detail.offline_bid_date ?? "",
      opening_time: t.detail.opening_time ?? "",
      closing_time: t.detail.closing_time ?? "",
      etender_url: t.detail.etender_url ?? "",
      bid_security: t.detail.bid_security ?? "",
      official_url: t.detail.official_url ?? "",
      summary: t.summary ?? "",
      eligibility: t.detail.eligibility ?? "",
      required_documents: (t.detail.required_documents ?? []).join("\n"),
      contact_name: t.detail.contact_name ?? "",
      contact_designation: t.detail.contact_designation ?? "",
      contact_email: t.detail.contact_email ?? "",
      contact_phone: t.detail.contact_phone ?? "",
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
            <textarea className={input + bad("title")} rows={2} value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={600} required />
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
            Government or private <span className="font-normal text-slate-400">(used by the filter on the Tenders page)</span>
            <select className={input + bad("tender_type")} value={form.tender_type} onChange={(e) => set("tender_type", e.target.value)}>
              <option value="">Not set (judged from issuer and links)</option>
              <option value="government">Government</option>
              <option value="psu">Government/PSUs</option>
              <option value="private">Private</option>
            </select>
          </label>
          <div className="block text-sm font-medium text-slate-700">
            Closing date and time <span className="font-normal text-slate-400">(last day and time to submit the bid, 24-hour, India time)</span>
            <DateTimeField label="Closing" date={form.closing_date} time={form.closing_time} onDate={(v) => set("closing_date", v)} onTime={(v) => set("closing_time", v)} dateInvalid={bad("closing_date") !== ""} timeInvalid={bad("closing_time") !== ""} />
          </div>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            E-tender submission web link <span className="font-normal text-slate-400">(where the bid is submitted online)</span>
            <input className={input + bad("etender_url")} value={form.etender_url} onChange={(e) => set("etender_url", e.target.value)} placeholder="https://mahatenders.gov.in" maxLength={500} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Published by government / issuer on <span className="font-normal text-slate-400">(date on the notice)</span>
            <input className={input + bad("issuer_published_date")} type="date" value={form.issuer_published_date} onChange={(e) => set("issuer_published_date", e.target.value)} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Published on bidcore.in <span className="font-normal text-slate-400">(empty = today)</span>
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
          <div className="block text-sm font-medium text-slate-700">
            Bid opening date and time <span className="font-normal text-slate-400">(24-hour, India time)</span>
            <DateTimeField label="Bid opening" date={form.online_bid_date} time={form.opening_time} onDate={(v) => set("online_bid_date", v)} onTime={(v) => set("opening_time", v)} dateInvalid={bad("online_bid_date") !== ""} timeInvalid={bad("opening_time") !== ""} />
          </div>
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
            <input className={input + bad("value_inr")} inputMode="decimal" value={rupeesShown(form.value_inr)} onChange={(e) => set("value_inr", e.target.value.replace(/[^\d.]/g, "").replace(/^(\d*\.\d*).*$/, "$1"))} placeholder="₹ 1,25,00,000" />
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
        <fieldset className="mt-5 border-t border-slate-200 pt-4">
          <legend className="sr-only">Contact for this tender</legend>
          <h3 className="text-sm font-semibold text-slate-900">Contact for this tender</h3>
          <p className="mt-1 text-xs text-slate-500">
            Whom to contact, mainly for private tenders. Everyone viewing the tender sees it. Left empty, a private tender shows the profile of the listed company with the same name as the organisation (see Companies).
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              Contact person
              <input className={input} value={form.contact_name} onChange={(e) => set("contact_name", e.target.value)} maxLength={120} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Designation
              <input className={input} value={form.contact_designation} onChange={(e) => set("contact_designation", e.target.value)} maxLength={100} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Contact email
              <input className={input + bad("contact_email")} type="email" value={form.contact_email} onChange={(e) => set("contact_email", e.target.value)} maxLength={200} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Contact phone
              <input className={input + bad("contact_phone")} type="tel" value={form.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} maxLength={40} placeholder="+91" />
            </label>
          </div>
        </fieldset>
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
          <div className="mt-2 flex flex-wrap items-end gap-3">
            <label className="block min-w-[14rem] flex-1 text-xs font-medium text-slate-600">
              Search
              <input
                type="search"
                className={input}
                placeholder="Title, reference, organisation, place…"
                aria-label="Search the tender list"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label className="block min-w-[11rem] text-xs font-medium text-slate-600">
              Category
              <select className={input} aria-label="Filter by category" value={fCategory} onChange={(e) => setFCategory(e.target.value)}>
                <option value="">All categories</option>
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block min-w-[14rem] text-xs font-medium text-slate-600">
              Organisation
              <select className={input} aria-label="Filter by organisation" value={fOrganization} onChange={(e) => setFOrganization(e.target.value)}>
                <option value="">All organisations</option>
                {organizationOptions.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </label>
            {filtering && (
              <button type="button" className={btn + " mb-px"} onClick={() => { setSearch(""); setFCategory(""); setFOrganization(""); }}>
                Clear filters
              </button>
            )}
          </div>
        )}
        {tenders.length > 0 && (
          <p className="mt-2 text-xs text-slate-500" data-testid="tender-count">
            {filtering ? `Showing ${shown.length} of ${tenders.length} tenders` : `${tenders.length} tender${tenders.length === 1 ? "" : "s"}`}
          </p>
        )}
        {tenders.length > 0 && shown.length === 0 && <p className="mt-2 rounded-md border border-slate-200 bg-white px-3 py-4 text-sm text-slate-600">No tender matches these filters.</p>}
        {shown.length > 0 && (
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
                {shown.map((t) => (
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
                            <>
                              <button
                                className={btn + " border-red-400 text-red-700"}
                                disabled={busy}
                                title="Deletes this tender from the website completely. The change log keeps a copy of what was deleted."
                                onClick={() => {
                                  setConfirmDelete(null);
                                  void send({ action: "delete", id: t.id }, t.origin === "software" ? "Tender deleted completely. If the BidcoreAI software publishes it again, it will come back." : "Tender deleted completely.");
                                }}
                              >
                                Confirm delete
                              </button>
                              <button className={btn} onClick={() => setConfirmDelete(null)}>Cancel</button>
                            </>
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
