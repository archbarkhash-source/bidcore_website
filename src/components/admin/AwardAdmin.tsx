"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { awardValueText, againstEstimate, OUTCOME_LABEL, OUTCOMES, TENDER_TYPE_LABEL, TENDER_TYPES, type AwardStatus, type PublicAward } from "@/lib/awards-core";

// The admin's awarded government tenders: add one, edit it, publish or take it back to draft, delete it. Talks only to /api/admin/awards.
interface List {
  items: PublicAward[];
  total: number;
  counts: Record<AwardStatus, number>;
}
type Form = Record<"tender_type" | "outcome" | "bids" | "title" | "reference_no" | "authority" | "state" | "city" | "category" | "awarded_to" | "company_slug" | "estimated_value" | "award_value" | "bidders" | "award_date" | "completion_period" | "source_url" | "summary", string>;

const EMPTY: Form = { tender_type: "government", outcome: "awarded", bids: "", title: "", reference_no: "", authority: "", state: "", city: "", category: "", awarded_to: "", company_slug: "", estimated_value: "", award_value: "", bidders: "", award_date: "", completion_period: "", source_url: "", summary: "" };
const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const day = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "No date");
const CATEGORIES = ["Civil", "Roads & Highways", "Bridges", "Buildings", "Electrical", "Mechanical", "Plumbing & Sanitary", "HVAC", "Fire Fighting", "Interiors", "Landscaping", "Water Supply", "Railways", "Other"];

export default function AwardAdmin() {
  const [list, setList] = useState<List | null>(null);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [form, setForm] = useState<Form>(EMPTY);
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(
    (s: string, query: string) =>
      fetch(`/api/admin/awards?status=${s}&q=${encodeURIComponent(query)}`, { cache: "no-store" })
        .then((r) => {
          if (!r.ok) throw new Error("not ok");
          return r.json() as Promise<List>;
        })
        .then((j) => {
          setList(j);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [],
  );
  useEffect(() => {
    const t = setTimeout(() => void load(status, q), 300);
    return () => clearTimeout(t);
  }, [status, q, load]);

  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function send(body: Record<string, unknown>, done: string): Promise<boolean> {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/awards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      setMsg(r.ok ? { ok: true, text: done } : { ok: false, text: j.error ?? "That did not work." });
      if (r.ok) await load(status, q);
      return r.ok;
    } catch {
      setMsg({ ok: false, text: "That did not work. Check your connection and try again." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const ok = await send(editing ? { action: "update", id: editing, ...form } : { action: "create", ...form }, editing ? "Award saved." : "Award saved as a draft. Publish it when it is checked.");
    if (ok) {
      setForm(EMPTY);
      setEditing(null);
    }
  }

  function edit(a: PublicAward) {
    setEditing(a.id);
    setMsg(null);
    setForm({
      tender_type: a.tender_type,
      outcome: a.outcome,
      bids: a.bids.map((b) => (b.amount === null ? b.company : `${b.company}, ${b.amount}`)).join("\n"),
      title: a.title,
      reference_no: a.reference_no ?? "",
      authority: a.authority,
      state: a.state ?? "",
      city: a.city ?? "",
      category: a.category ?? "",
      awarded_to: a.awarded_to ?? "",
      company_slug: a.company_slug ?? "",
      estimated_value: a.estimated_value === null ? "" : String(a.estimated_value),
      award_value: a.award_value === null ? "" : String(a.award_value),
      bidders: a.bidders === null ? "" : String(a.bidders),
      award_date: a.award_date ?? "",
      completion_period: a.completion_period ?? "",
      source_url: a.source_url ?? "",
      summary: a.summary ?? "",
    });
    document.getElementById("add")?.scrollIntoView({ behavior: "smooth" });
  }

  const field = (k: keyof Form, label: string, props: { placeholder?: string; type?: string; required?: boolean; maxLength?: number; hint?: string } = {}) => (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input className={input} value={form[k]} onChange={(e) => set(k, e.target.value)} placeholder={props.placeholder} type={props.type ?? "text"} required={props.required} maxLength={props.maxLength ?? 300} />
      {props.hint && <span className="mt-0.5 block text-xs font-normal text-slate-500">{props.hint}</span>}
    </label>
  );

  return (
    <div className="mt-4 space-y-6">
      <form id="add" onSubmit={submit} className="scroll-mt-4 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">{editing ? "Edit award result" : "Add a tender award result"}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Type of tender
            <select className={input} value={form.tender_type} onChange={(e) => set("tender_type", e.target.value)}>
              {TENDER_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TENDER_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Result
            <select className={input} value={form.outcome} onChange={(e) => set("outcome", e.target.value)}>
              {OUTCOMES.map((o) => (
                <option key={o} value={o}>
                  {OUTCOME_LABEL[o]}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">{field("title", "Name of the work *", { required: true, placeholder: "Construction of 4-lane flyover at ...", maxLength: 300 })}</div>
          {field("authority", form.tender_type === "private" ? "Tender floated by (company or client) *" : "Department or body *", { required: true, placeholder: form.tender_type === "private" ? "XYZ Developers Pvt Ltd" : "Public Works Department, Maharashtra", maxLength: 200 })}
          {field("reference_no", "Tender / NIT number", { placeholder: "PWD/2026/114", maxLength: 120 })}
          {field("awarded_to", "Won by (company)", { placeholder: "Left empty, the lowest bid below is used", maxLength: 200 })}
          {field("company_slug", "Their Bidcore profile address (optional)", { placeholder: "abc-infrastructure-pvt-ltd-delhi", hint: "The last part of their company page address, to link the award to their profile." })}
          {field("state", "State", { placeholder: "Maharashtra", maxLength: 80 })}
          {field("city", "City or district", { placeholder: "Nagpur", maxLength: 100 })}
          <label className="block text-sm font-medium text-slate-700">
            Category
            <select className={input} value={form.category} onChange={(e) => set("category", e.target.value)}>
              <option value="">Choose</option>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {field("award_date", "Result date", { type: "date" })}
          {field("estimated_value", "Estimated value (rupees)", { placeholder: "25000000", hint: "As the tender notice gave it." })}
          {field("award_value", "Contract value (rupees)", { placeholder: "23850000", hint: "The winner's bid. Left empty, the lowest bid below is used." })}
          {field("bidders", "Bids received", { placeholder: "7", type: "number" })}
          {field("completion_period", "Time to complete", { placeholder: "18 months", maxLength: 100 })}
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Bids received (optional)
            <textarea className={input + " font-mono"} rows={5} value={form.bids} onChange={(e) => set("bids", e.target.value)} placeholder={"ABC Infra Pvt Ltd, 23850000\nXYZ Builders, 24510000\nPQR Constructions, 25100000"} />
            <span className="mt-0.5 block text-xs font-normal text-slate-500">One bid per line: the company, a comma, the amount in rupees. They are listed lowest first (L1, L2, L3).</span>
          </label>
          <div className="sm:col-span-2">{field("source_url", "Link to the award notice", { placeholder: "https://eprocure.gov.in/...", maxLength: 500, hint: "Shown on the public page so readers can check the source." })}</div>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Note (optional)
            <textarea className={input} rows={3} maxLength={1500} value={form.summary} onChange={(e) => set("summary", e.target.value)} placeholder="Plain words about the work or the award." />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50">
            {busy ? "Saving..." : editing ? "Save changes" : "Save as draft"}
          </button>
          {editing && (
            <button type="button" className={btn} onClick={() => { setEditing(null); setForm(EMPTY); }}>
              Cancel
            </button>
          )}
          {msg && (
            <span role="status" className={`text-sm font-medium ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
              {msg.text}
            </span>
          )}
        </div>
      </form>

      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[14rem] flex-1 text-sm font-medium text-slate-700">
          Search the work, department, company or number
          <input className={input} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Show
          <select className={input} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
          </select>
        </label>
        {list && (
          <span className="pb-2 text-sm text-slate-500">
            {list.counts.published} published · {list.counts.draft} drafts
          </span>
        )}
      </div>
      {failed && <p className="text-sm text-red-700">The awards could not be loaded. Check that you are signed in and try again.</p>}
      {list && list.items.length === 0 && <p className="text-sm text-slate-500">No awards yet. Add the first one above.</p>}

      <ul className="space-y-2">
        {list?.items.map((a) => (
          <li key={a.id} className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-slate-900">{a.title}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs ${a.status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{a.status === "published" ? "Published" : "Draft"}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {a.tender_type === "private" ? "Private" : "Government"} · {a.awarded_to ?? OUTCOME_LABEL[a.outcome]} · {awardValueText(a.award_value)}
              {againstEstimate(a.estimated_value, a.award_value) ? ` (${againstEstimate(a.estimated_value, a.award_value)})` : ""} · {a.authority}
              {a.state ? ` · ${[a.city, a.state].filter(Boolean).join(", ")}` : ""} · {day(a.award_date)}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {a.status === "published" ? (
                <>
                  <Link className={btn} href={`/award-results/${a.slug}`} target="_blank">
                    View on the site
                  </Link>
                  <button className={btn} disabled={busy} onClick={() => send({ action: "unpublish", id: a.id }, "Moved back to drafts. It is no longer public.")}>
                    Unpublish
                  </button>
                </>
              ) : (
                <button className={btn + " border-emerald-500 text-emerald-800"} disabled={busy} onClick={() => send({ action: "publish", id: a.id }, "Published. It is on the Tender Award Results page now.")}>
                  Publish
                </button>
              )}
              <button className={btn} disabled={busy} onClick={() => edit(a)}>
                Edit
              </button>
              <button
                className={btn + " border-red-200 text-red-700 hover:bg-red-50"}
                disabled={busy}
                onClick={() => {
                  if (confirm("Delete this award for good?")) void send({ action: "delete", id: a.id }, "Award deleted.");
                }}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
