"use client";

import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Eye, X } from "lucide-react";
import { EXTRA_KEYS, type ExtraKey } from "@/lib/admin-tenders-core";
import type { Tender as PublicTender } from "@/lib/bidcore-api";
import { tenderPath } from "@/lib/tender-search";
import { tenderFacts } from "@/lib/tender-facts";
import PathTrail from "@/components/PathTrail";
import TenderFacts from "@/components/TenderFacts";
import TenderContact from "@/components/TenderContact";
import { StatusBadge } from "@/components/TenderCard";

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
  status: "published" | "draft" | "withdrawn";
  origin: "admin" | "software";
  actions: string[];
  detail: { official_url?: string; eligibility?: string; issuer_published_date?: string; clarification_deadline?: string; site_visit_date?: string; online_bid_date?: string; offline_bid_date?: string; opening_time?: string; closing_time?: string; etender_url?: string; bid_security?: string; required_documents?: string[]; tender_type?: string; contact_name?: string; contact_designation?: string; contact_email?: string; contact_phone?: string } & Partial<Record<ExtraKey, string | number>>;
}
interface AuditRow {
  id: number;
  at: string;
  admin_id: string;
  action: string;
  tender_id: number | null;
}

const BASE = { title: "", reference_no: "", organization: "", category: "", tender_type: "", state: "", city: "", value_inr: "", closing_date: "", published_date: "", issuer_published_date: "", clarification_deadline: "", site_visit_date: "", online_bid_date: "", offline_bid_date: "", opening_time: "", closing_time: "", etender_url: "", bid_security: "", official_url: "", summary: "", eligibility: "", required_documents: "", contact_name: "", contact_designation: "", contact_email: "", contact_phone: "" };
const EMPTY = { ...BASE, ...(Object.fromEntries(EXTRA_KEYS.map((k) => [k, ""])) as Record<ExtraKey, string>) };
type Form = typeof EMPTY;

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";

// The choices, named as NHAI and the state e-procurement portals name them.
const TENDER_TYPES = ["Open Tender", "Limited Tender", "Single Tender", "Global Tender", "Expression of Interest (EOI)", "Request for Proposal (RFP)", "Request for Quotation (RFQ)", "Rate Contract"];
const TENDER_CATEGORIES = ["Works", "Goods", "Services", "Consultancy"];
const CONTRACT_TYPES = ["Item rate", "Percentage rate", "Lump sum", "Item rate / Percentage rate", "EPC", "Turnkey", "HAM (Hybrid Annuity)", "BOT (Toll)", "BOT (Annuity)", "Rate contract", "Supply", "Annual maintenance (AMC)", "Other"];
const PAYMENT_MODES = ["Online", "Offline", "Online or offline"];

/** The sections of the form, as the portals group them. `fields` is what an error message can name, so the section holding a wrong field opens by itself. */
const SECTIONS: { id: string; title: string; hint: string; fields: string[] }[] = [
  { id: "basic", title: "Basic Details", hint: "Title, reference, tender ID, type and category", fields: ["title", "tender_type"] },
  { id: "org", title: "Organisation Details", hint: "Who invites the tender", fields: [] },
  { id: "work", title: "Work Item Details", hint: "Scope, estimated value, period of work", fields: ["value_inr", "bid_validity_days"] },
  { id: "location", title: "Location Details", hint: "Country, state, district, city, PIN code", fields: ["pincode"] },
  { id: "dates", title: "Critical Dates", hint: "Document sale, clarifications, pre-bid meeting, bid submission and opening", fields: ["issuer_published_date", "published_date", "clarification_deadline", "site_visit_date", "online_bid_date", "offline_bid_date", "opening_time", "closing_date", "closing_time", "doc_download_start", "doc_download_end", "clarification_start", "bid_submission_start", "doc_download_start_time", "doc_download_end_time", "clarification_start_time", "bid_submission_start_time", "site_visit_time"] },
  { id: "fees", title: "Tender Fee, EMD and Bid Security", hint: "Amounts in rupees, payment mode, exemption", fields: ["tender_fee", "emd_amount", "emd_exemption", "bid_security_amount", "performance_security"] },
  { id: "docs", title: "Covers, Eligibility and Documents", hint: "Number of covers, eligibility, documents to submit", fields: ["number_of_covers"] },
  { id: "links", title: "Tender Links", hint: "Official notice and the e-tender portal", fields: ["official_url", "etender_url"] },
  { id: "contact", title: "Contact Details", hint: "Whom to contact about the tender", fields: ["contact_email", "contact_phone"] },
];

/** The estimated value as the Indian reader writes it: the rupee sign and lakh / crore commas (2,88,119). The form keeps only the digits; the commas and the sign are for the eye. */
function rupeesShown(raw: string): string {
  if (!raw) return "";
  const [whole, frac] = raw.split(".");
  const grouped = whole ? Number(whole).toLocaleString("en-IN", { maximumFractionDigits: 0 }) : "0";
  return `₹ ${grouped}${frac !== undefined ? `.${frac}` : ""}`;
}
const digitsOnly = (v: string) => v.replace(/[^\d.]/g, "").replace(/^(\d*\.\d*).*$/, "$1");

/** What the public tender page would receive for what is typed in the form (nothing is saved). */
function previewOf(f: Form): PublicTender {
  const more: Record<string, string | number> = {};
  for (const k of EXTRA_KEYS) if (f[k as ExtraKey]) more[k] = f[k as ExtraKey];
  const n = (v: string) => (v ? Number(v) : null);
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: 0,
    slug: "preview",
    title: f.title.trim() || "(No title yet)",
    reference_no: f.reference_no || null,
    organization: f.organization || null,
    category: f.category || null,
    state: f.state || null,
    city: f.city || null,
    location: [f.city, f.state].filter(Boolean).join(", ") || null,
    value_inr: n(f.value_inr),
    summary: f.summary || null,
    published_at: `${f.published_date || today}T12:00:00Z`,
    issuer_published_date: f.issuer_published_date || null,
    closing_date: f.closing_date || null,
    status: "open",
    submission_mode: "external",
    amended_at: null,
    amendment_count: 0,
    eligibility: f.eligibility || null,
    clarification_deadline: f.clarification_deadline || null,
    site_visit_date: f.site_visit_date || null,
    online_bid_date: f.online_bid_date || null,
    offline_bid_date: f.offline_bid_date || null,
    opening_time: f.opening_time || null,
    closing_time: f.closing_time || null,
    etender_url: f.etender_url || null,
    bid_security: f.bid_security || null,
    official_url: f.official_url || null,
    required_documents: f.required_documents.split(/\r?\n/).map((d) => d.trim()).filter(Boolean),
    more,
  };
}

/** One collapsible section of the form: a header with a chevron; the fields show when it is open. */
function Section({ title, hint, open, onToggle, children, id }: { title: string; hint: string; open: boolean; onToggle: () => void; children: ReactNode; id: string }) {
  return (
    <section className="rounded-md border border-slate-200">
      <button type="button" id={`tender-section-${id}`} aria-expanded={open} aria-controls={`tender-panel-${id}`} onClick={onToggle} className="flex w-full items-center justify-between gap-3 rounded-md bg-slate-50 px-3 py-2.5 text-left hover:bg-slate-100">
        <span>
          <span className="block text-sm font-semibold text-slate-900">{title}</span>
          <span className="block text-xs text-slate-500">{hint}</span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div id={`tender-panel-${id}`} role="region" aria-labelledby={`tender-section-${id}`} className="grid gap-3 border-t border-slate-200 p-3 sm:grid-cols-2">
          {children}
        </div>
      )}
    </section>
  );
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
  const [open, setOpen] = useState<string[]>(["basic", "dates"]); // the sections shown open
  const [preview, setPreview] = useState(false);
  const publishNext = useRef(false); // set by "Save and publish": the next submit of the form also publishes
  const editingStatus = tenders.find((t) => t.id === editing)?.status; // the status of the tender being edited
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
      const hay = [t.title, t.reference_no, t.organization, t.category, t.city, t.state, t.summary, t.detail.tender_id].filter(Boolean).join(" ").toLowerCase();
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

  // Escape closes the preview.
  useEffect(() => {
    if (!preview) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPreview(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview]);

  async function send(body: Record<string, unknown>, done: string, publishAfter = false): Promise<boolean> {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/tenders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg({ ok: false, text: j.error ?? "That did not work.", field: j.field });
        const section = SECTIONS.find((s) => s.fields.includes(j.field));
        if (section) setOpen((o) => (o.includes(section.id) ? o : [...o, section.id])); // show the section holding the wrong field
        return false;
      }
      if (publishAfter) {
        // saved: now publish it (a new tender has its id in the answer, an edited one already has it)
        const id = j.tender?.id ?? (typeof body.id === "number" ? body.id : null);
        const p = id === null ? null : await fetch("/api/admin/tenders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "restore", id }) });
        if (!p || !p.ok) {
          setMsg({ ok: false, text: "Saved as a draft, but it could not be published. Try Publish in the list below." });
          await load();
          return true;
        }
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
    const publish = publishNext.current;
    publishNext.current = false;
    // A new tender is saved as a draft unless "Save and publish" was pressed: a draft is not on the public pages until it is published.
    const ok = await send(
      { action: editing ? "update" : "create", id: editing, ...(editing ? {} : { draft: !publish }), ...form },
      publish ? "Saved and published. It shows on the public tender pages within a minute." : editing ? "Tender updated." : "Saved as a draft. Preview it, then publish it from the list below.",
      publish,
    );
    if (ok) {
      setForm(EMPTY);
      setEditing(null);
    }
  }

  function edit(t: Tender) {
    setEditing(t.id);
    const extra = Object.fromEntries(EXTRA_KEYS.map((k) => [k, t.detail[k as ExtraKey] != null ? String(t.detail[k as ExtraKey]) : ""])) as Record<ExtraKey, string>;
    setForm({
      ...extra,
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
  const toggle = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const sec = (id: string, children: ReactNode) => {
    const s = SECTIONS.find((x) => x.id === id)!;
    return <Section id={id} title={s.title} hint={s.hint} open={open.includes(id)} onToggle={() => toggle(id)}>{children}</Section>;
  };

  // Field helpers: the label, the box and the red border of a refused field.
  const label = "block text-sm font-medium text-slate-700";
  const hint = (t: string) => <span className="font-normal text-slate-400"> ({t})</span>;
  const text = (k: keyof Form, name: string, o: { note?: string; max?: number; placeholder?: string; wide?: boolean; type?: string } = {}) => (
    <label className={`${label}${o.wide ? " sm:col-span-2" : ""}`}>
      {name}{o.note && hint(o.note)}
      <input className={input + bad(k)} type={o.type} value={form[k]} onChange={(e) => set(k, e.target.value)} maxLength={o.max ?? 200} placeholder={o.placeholder} />
    </label>
  );
  const area = (k: keyof Form, name: string, o: { note?: string; max?: number; rows?: number; wide?: boolean } = {}) => (
    <label className={`${label}${o.wide ? " sm:col-span-2" : ""}`}>
      {name}{o.note && hint(o.note)}
      <textarea className={input + bad(k)} rows={o.rows ?? 3} value={form[k]} onChange={(e) => set(k, e.target.value)} maxLength={o.max} />
    </label>
  );
  const money = (k: keyof Form, name: string, note?: string) => (
    <label className={label}>
      {name}{note && hint(note)}
      <input className={input + bad(k)} inputMode="decimal" value={rupeesShown(form[k])} onChange={(e) => set(k, digitsOnly(e.target.value))} placeholder="₹ 1,25,000" />
    </label>
  );
  const pick = (k: keyof Form, name: string, options: string[], o: { note?: string; none?: string; values?: [string, string][] } = {}) => {
    const values = o.values ?? options.map((x): [string, string] => [x, x]);
    return (
      <label className={label}>
        {name}{o.note && hint(o.note)}
        <select className={input + bad(k)} value={form[k]} onChange={(e) => set(k, e.target.value)}>
          <option value="">{o.none ?? "Not set"}</option>
          {values.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
          {form[k] && !values.some(([v]) => v === form[k]) && <option value={form[k]}>{form[k]}</option>}
        </select>
      </label>
    );
  };
  const when = (dateKey: keyof Form, timeKey: keyof Form | null, name: string, note?: string) => (
    <div className={label}>
      {name}{note && hint(note)}
      {timeKey ? (
        <DateTimeField label={name} date={form[dateKey]} time={form[timeKey]} onDate={(v) => set(dateKey, v)} onTime={(v) => set(timeKey, v)} dateInvalid={bad(dateKey) !== ""} timeInvalid={bad(timeKey) !== ""} />
      ) : (
        <input className={input + bad(dateKey)} type="date" value={form[dateKey]} onChange={(e) => set(dateKey, e.target.value)} />
      )}
    </div>
  );

  const previewTender = preview ? previewOf(form) : null;
  const previewContact = form.contact_name || form.contact_email || form.contact_phone ? { company: form.organization || null, companySlug: null, about: null, website: null, name: form.contact_name || null, designation: form.contact_designation || null, email: form.contact_email || null, phone: form.contact_phone || null, fromProfile: false } : null;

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

      {previewTender && (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 sm:p-8" role="dialog" aria-modal="true" aria-label="Preview of the tender page" onClick={(e) => e.target === e.currentTarget && setPreview(false)}>
          <div className="w-full max-w-5xl rounded-lg bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-lg border-b border-slate-200 bg-amber-50 px-4 py-2.5">
              <p className="text-sm text-amber-900"><strong>Preview.</strong> This is how the tender page will look on bidcore.in. Nothing is saved yet.</p>
              <button type="button" className={btn + " inline-flex items-center gap-1"} onClick={() => setPreview(false)}>
                <X className="h-3.5 w-3.5" aria-hidden /> Close preview
              </button>
            </div>
            {/* Links inside the preview do not leave the form. */}
            <div className="px-4 py-8 sm:px-6" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) e.preventDefault(); }}>
              <PathTrail steps={tenderPath(previewTender)} />
              <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
                <h1 className={`max-w-3xl font-bold leading-snug text-brand-navy ${previewTender.title.length > 160 ? "text-lg sm:text-xl" : "text-2xl sm:text-3xl"}`}>{previewTender.title}</h1>
                <StatusBadge tender={previewTender} />
              </div>
              <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
                <div className="space-y-8 lg:col-span-2">
                  <section>
                    <h2 className="text-lg font-semibold text-slate-900">Scope of work</h2>
                    <p className="mt-2 whitespace-pre-line text-slate-600">{previewTender.summary || "No scope of work is given for this tender."}</p>
                  </section>
                  {previewTender.eligibility && (
                    <section>
                      <h2 className="text-lg font-semibold text-slate-900">Eligibility requirements</h2>
                      <p className="mt-2 whitespace-pre-line text-slate-600">{previewTender.eligibility}</p>
                    </section>
                  )}
                  {previewTender.required_documents && previewTender.required_documents.length > 0 && (
                    <section>
                      <h2 className="text-lg font-semibold text-slate-900">Tender documents</h2>
                      <h3 className="mt-3 text-sm font-semibold text-slate-800">Documents your quotation must include</h3>
                      <ul className="mt-1 list-disc pl-5 text-sm text-slate-600">
                        {previewTender.required_documents.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    </section>
                  )}
                </div>
                <aside className="space-y-6">
                  <TenderFacts groups={tenderFacts(previewTender)} />
                  {previewContact && <TenderContact contact={previewContact} />}
                </aside>
              </div>
            </div>
          </div>
        </div>
      )}

      <form id="add" onSubmit={submit} className="scroll-mt-24 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">{editing ? "Edit tender" : "Add a tender"}</h2>
          <div className="flex gap-3 text-xs">
            <button type="button" className="font-medium text-slate-600 hover:underline" onClick={() => setOpen(SECTIONS.map((s) => s.id))}>Expand all</button>
            <button type="button" className="font-medium text-slate-600 hover:underline" onClick={() => setOpen([])}>Collapse all</button>
          </div>
        </div>
        {tenders.find((t) => t.id === editing)?.origin === "software" && (
          <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
            This tender was published from the BidcoreAI software. Your changes show on the website now, but if the tender is published again from the software, the software&apos;s version replaces them.
          </p>
        )}
        <div className="mt-3 space-y-2">
          {sec("basic", (
            <>
              <label className={`${label} sm:col-span-2`}>
                Title *
                <textarea className={input + bad("title")} rows={2} value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={600} />
              </label>
              {text("reference_no", "Reference number", { max: 120 })}
              {text("tender_id", "Tender ID", { max: 120, note: "the portal's own ID" })}
              {pick("procurement_type", "Tender type", TENDER_TYPES)}
              {pick("tender_category", "Tender category", TENDER_CATEGORIES)}
              {pick("contract_type", "Type of contract", CONTRACT_TYPES)}
              {text("opportunity_type", "Opportunity type", { max: 60, placeholder: "Direct Bid" })}
              {text("category", "Work category", { max: 100, placeholder: "Roads & Highways" })}
              {pick("tender_type", "Government or private", [], { note: "used by the filter on the Tenders page", none: "Not set (judged from issuer and links)", values: [["government", "Government"], ["psu", "Government/PSUs"], ["private", "Private"]] })}
            </>
          ))}
          {sec("org", (
            <>
              {text("organization", "Organisation", { max: 200, note: "issued by" })}
              {text("department", "Department", { max: 200 })}
              {text("organisation_chain", "Organisation chain", { max: 300, wide: true, placeholder: "Ministry of Road Transport and Highways || NHAI || PIU Nagpur" })}
              {text("inviting_authority_name", "Inviting authority name", { max: 200, wide: true })}
              {area("inviting_authority_address", "Inviting authority address", { max: 400, rows: 2, wide: true })}
            </>
          ))}
          {sec("work", (
            <>
              {area("summary", "Scope of work / summary", { max: 8000, wide: true })}
              {money("value_inr", "Estimated value (rupees)")}
              {text("completion_period", "Completion period", { max: 100, placeholder: "18 months" })}
              {text("bid_validity_days", "Bid validity", { max: 4, note: "days", placeholder: "90" })}
            </>
          ))}
          {sec("location", (
            <>
              {text("country", "Country", { max: 60, placeholder: "India" })}
              {text("state", "State", { max: 100 })}
              {text("district", "District", { max: 100 })}
              {text("city", "City", { max: 120 })}
              {text("pincode", "PIN code", { max: 6, placeholder: "400001" })}
              {text("work_location", "Work location / site", { max: 300, wide: true, note: "village, stretch or site" })}
            </>
          ))}
          {sec("dates", (
            <>
              {when("issuer_published_date", null, "Published by government / issuer on", "date on the notice")}
              {when("published_date", null, "Published on bidcore.in", "empty = today")}
              {when("doc_download_start", "doc_download_start_time", "Download documents from", "24-hour, India time")}
              {when("doc_download_end", "doc_download_end_time", "Download documents until", "24-hour, India time")}
              {when("clarification_start", "clarification_start_time", "Clarification start", "24-hour, India time")}
              {when("clarification_deadline", null, "RFI / clarification due date")}
              {when("site_visit_date", "site_visit_time", "Pre-bid meeting", "24-hour, India time")}
              {text("pre_bid_venue", "Pre-bid meeting venue", { max: 300 })}
              {when("bid_submission_start", "bid_submission_start_time", "Bid submission start", "24-hour, India time")}
              {when("closing_date", "closing_time", "Closing date and time", "last day and time to submit the bid, 24-hour, India time")}
              {when("online_bid_date", "opening_time", "Bid opening date and time", "24-hour, India time")}
              {when("offline_bid_date", null, "Offline bid submission date", "physical documents")}
            </>
          ))}
          {sec("fees", (
            <>
              {money("tender_fee", "Tender fee")}
              {pick("payment_mode", "Payment mode", PAYMENT_MODES)}
              {money("emd_amount", "EMD amount", "earnest money deposit")}
              {pick("emd_exemption", "EMD exemption allowed", [], { values: [["yes", "Yes"], ["no", "No"]] })}
              {money("bid_security_amount", "Bid security amount")}
              {text("bid_security", "Bid security, as the notice states it", { max: 300, placeholder: "Original Bank Guarantee against Bid Security" })}
              {text("bid_security_form", "Form of EMD / bid security", { max: 200, placeholder: "Bank guarantee, DD, e-payment" })}
              {money("performance_security", "Performance security")}
            </>
          ))}
          {sec("docs", (
            <>
              {text("number_of_covers", "Number of covers", { max: 1, placeholder: "2" })}
              {text("cover_type", "Cover type", { max: 100, placeholder: "Technical and Financial" })}
              {area("eligibility", "Eligibility")}
              {area("required_documents", "Documents to submit", { note: "one per line" })}
            </>
          ))}
          {sec("links", (
            <>
              {text("official_url", "Official notice (web address)", { max: 500, placeholder: "https://", wide: true })}
              {text("etender_url", "E-tender submission web link", { max: 500, wide: true, note: "where the bid is submitted online", placeholder: "https://mahatenders.gov.in" })}
            </>
          ))}
          {sec("contact", (
            <>
              <p className="text-xs text-slate-500 sm:col-span-2">
                Whom to contact, mainly for private tenders. Everyone viewing the tender sees it. Left empty, a private tender shows the profile of the listed company with the same name as the organisation (see Companies).
              </p>
              {text("contact_name", "Contact person", { max: 120 })}
              {text("contact_designation", "Designation", { max: 100 })}
              {text("contact_email", "Contact email", { max: 200, type: "email" })}
              {text("contact_phone", "Contact phone", { max: 40, type: "tel", placeholder: "+91" })}
            </>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="submit" disabled={busy} onClick={() => { publishNext.current = false; }} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {editing ? "Save changes" : "Save as draft"}
          </button>
          {(!editing || editingStatus === "draft") && (
            <button type="submit" disabled={busy} onClick={() => { publishNext.current = true; }} className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
              Save and publish
            </button>
          )}
          <button type="button" className={btn + " inline-flex items-center gap-1.5 px-4 py-2 text-sm"} onClick={() => setPreview(true)}>
            <Eye className="h-4 w-4" aria-hidden /> Preview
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
                      <a className="font-medium text-slate-900 underline-offset-2 hover:underline" href={t.status === "published" ? `/tenders/${t.slug}` : `/admin/preview/tender/${t.slug}`} target="_blank" rel="noreferrer">{t.title}</a>
                      <div className="text-xs text-slate-500">{[t.organization, [t.city, t.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">{t.closing_date ?? "-"}</td>
                    <td className="px-3 py-2">{t.status === "published" ? "Public" : t.status === "draft" ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">Draft</span> : "Withdrawn"}</td>
                    <td className="px-3 py-2">{t.origin === "admin" ? "This page" : "BidcoreAI software"}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1.5">
                        {t.actions.includes("update") && <button className={btn} disabled={busy} onClick={() => edit(t)}>Edit</button>}
                        {t.status === "published" ? (
                          <button className={btn} disabled={busy} onClick={() => send({ action: "withdraw", id: t.id }, "Withdrawn from the public pages.")}>Withdraw</button>
                        ) : t.status === "draft" ? (
                          <>
                            <a className={btn} href={`/admin/preview/tender/${t.slug}`} target="_blank" rel="noreferrer">Preview</a>
                            <button className={btn + " border-emerald-500 text-emerald-800"} disabled={busy} onClick={() => send({ action: "restore", id: t.id }, "Published. It shows on the public tender pages within a minute.")}>Publish</button>
                          </>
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
