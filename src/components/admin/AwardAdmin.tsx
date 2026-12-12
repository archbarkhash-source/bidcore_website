"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Eye, X } from "lucide-react";
import AwardPageView from "@/components/AwardPageView";
import { awardValueText, againstEstimate, OUTCOME_LABEL, OUTCOMES, parseAward, TENDER_TYPE_LABEL, TENDER_TYPES, type AwardStatus, type PublicAward } from "@/lib/awards-core";

// The admin's awarded government tenders: add one, edit it, publish or take it back to draft, delete it. Talks only to /api/admin/awards.
interface List {
  items: PublicAward[];
  total: number;
  counts: Record<AwardStatus, number>;
}
type Form = Record<"tender_type" | "outcome" | "bids" | "title" | "reference_no" | "authority" | "state" | "city" | "category" | "awarded_to" | "company_slug" | "estimated_value" | "award_value" | "bidders" | "award_date" | "completion_period" | "source_url" | "summary", string>;

const EMPTY: Form = { tender_type: "government", outcome: "awarded", bids: "", title: "", reference_no: "", authority: "", state: "", city: "", category: "", awarded_to: "", company_slug: "", estimated_value: "", award_value: "", bidders: "", award_date: "", completion_period: "", source_url: "", summary: "" };
type BidRow = { company: string; amount: string };
const EMPTY_ROWS: BidRow[] = [
  { company: "", amount: "" },
  { company: "", amount: "" },
  { company: "", amount: "" },
];
const OTHER = "__other";
/** The amount of a typed row in rupees (commas and a rupee sign allowed), or null when there is none or it is not a number. */
const amountOf = (t: string): number | null => {
  const n = Number(t.replace(/[₹,\s]|rs\.?/gi, ""));
  return t.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : null;
};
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
  const [rows, setRows] = useState<BidRow[]>(EMPTY_ROWS);
  const [winnerChoice, setWinnerChoice] = useState("");
  const publishNext = useRef(false); // set by "Save and publish": the next submit of the form also publishes
  const [previewing, setPreviewing] = useState<PublicAward | null>(null); // the result page as it will look, built from the form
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
  const setRow = (i: number, p: Partial<BidRow>) => setRows((x) => x.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const removeRow = (i: number) => setRows((x) => (x.length > 1 ? x.filter((_, j) => j !== i) : [{ company: "", amount: "" }]));
  // The rank of each row by its amount, lowest first (L1, L2, ...). A row with no company or no amount has no rank.
  const ranked = rows
    .map((r, i) => ({ i, amount: amountOf(r.amount), ok: r.company.trim() !== "" }))
    .filter((r) => r.ok && r.amount !== null)
    .sort((a, b) => (a.amount as number) - (b.amount as number) || a.i - b.i);
  const rankOf = (i: number) => {
    const k = ranked.findIndex((r) => r.i === i);
    return k < 0 ? 0 : k + 1;
  };
  const named = [...new Set(rows.map((r) => r.company.trim()).filter(Boolean))];
  const rankByName: Record<string, number> = {};
  for (const r of ranked) rankByName[rows[r.i].company.trim()] ??= rankOf(r.i);
  function chooseWinner(v: string) {
    setWinnerChoice(v);
    set("awarded_to", v === OTHER || v === "" ? (v === OTHER ? form.awarded_to : "") : v);
  }

  async function send(body: Record<string, unknown>, done: string, publishAfter = false): Promise<boolean> {
    setBusy(true);
    setMsg(null);
    const post = (b: Record<string, unknown>) => fetch("/api/admin/awards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
    try {
      const r = await post(body);
      const j = (await r.json().catch(() => ({}))) as { error?: string; award?: { id?: number } };
      if (!r.ok) {
        setMsg({ ok: false, text: j.error ?? "That did not work." });
        return false;
      }
      if (publishAfter) {
        // saved: now publish it (a new award has its id in the answer, an edited one already has it)
        const id = j.award?.id ?? (typeof body.id === "number" ? body.id : null);
        const p = id === null ? null : await post({ action: "publish", id });
        if (!p || !p.ok) {
          const pj = p ? ((await p.json().catch(() => ({}))) as { error?: string }) : {};
          setMsg({ ok: false, text: `Saved as a draft, but it could not be published: ${pj.error ?? "try Publish in the list below."}` });
          await load(status, q);
          return true;
        }
      }
      setMsg({ ok: true, text: done });
      await load(status, q);
      return true;
    } catch {
      setMsg({ ok: false, text: "That did not work. Check your connection and try again." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  // The result page as it will look, from what is typed now (nothing is saved). The same checks as saving, so a mistake is shown here first.
  function openPreview() {
    const bids = rows.filter((r) => r.company.trim() || r.amount.trim()).map((r) => ({ company: r.company.trim(), amount: r.amount.trim() }));
    const r = parseAward({ ...form, bids });
    if (!r.ok) {
      setMsg({ ok: false, text: r.message });
      return;
    }
    setMsg(null);
    setPreviewing({ ...r.value, id: 0, slug: "preview", status: "draft", updated_at: new Date().toISOString() });
  }
  // Escape closes the preview.
  useEffect(() => {
    if (!previewing) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPreviewing(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewing]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const bids = rows.filter((r) => r.company.trim() || r.amount.trim()).map((r) => ({ company: r.company.trim(), amount: r.amount.trim() }));
    const publish = publishNext.current;
    publishNext.current = false;
    const ok = await send(
      editing ? { action: "update", id: editing, ...form, bids } : { action: "create", ...form, bids },
      publish ? "Saved and published. It is on the Tender Award Results page now." : editing ? "Award saved." : "Award saved as a draft. Publish it when it is checked.",
      publish,
    );
    if (ok) {
      setForm(EMPTY);
      setRows(EMPTY_ROWS);
      setWinnerChoice("");
      setEditing(null);
    }
  }

  function edit(a: PublicAward) {
    setEditing(a.id);
    setMsg(null);
    setForm({
      tender_type: a.tender_type,
      outcome: a.outcome,
      bids: "",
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
    setRows(a.bids.length ? a.bids.map((b) => ({ company: b.company, amount: b.amount === null ? "" : String(b.amount) })) : EMPTY_ROWS);
    setWinnerChoice(!a.awarded_to ? "" : a.bids.some((b) => b.company === a.awarded_to) ? a.awarded_to : OTHER);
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
      {previewing && (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 sm:p-8" role="dialog" aria-modal="true" aria-label="Preview of the award result page" onClick={(e) => e.target === e.currentTarget && setPreviewing(null)}>
          <div className="w-full max-w-4xl rounded-lg bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-t-lg border-b border-slate-200 bg-amber-50 px-4 py-2.5">
              <p className="text-sm text-amber-900">
                <strong>Preview.</strong> This is how the result page will look on bidcore.in. Nothing is saved yet.
              </p>
              <button type="button" className={btn + " inline-flex items-center gap-1"} onClick={() => setPreviewing(null)}>
                <X className="h-3.5 w-3.5" aria-hidden /> Close preview
              </button>
            </div>
            {/* Links inside the preview do not leave the form. */}
            <div
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a")) e.preventDefault();
              }}
            >
              <AwardPageView a={previewing} companyHref={previewing.company_slug ? `/contractor/${previewing.company_slug}` : null} />
            </div>
          </div>
        </div>
      )}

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
          {field("award_value", "Contract value (rupees)", { placeholder: "23850000", hint: "The awardee's bid. Left empty, the awardee's amount from the bidders is used (L1 if no awardee is chosen)." })}
          {field("bidders", "Number of bids received", { placeholder: "7", type: "number", hint: "If more bids were received than the bidders you list." })}
          {field("completion_period", "Time to complete", { placeholder: "18 months", maxLength: 100 })}
          <div className="sm:col-span-2">
            <p className="text-sm font-medium text-slate-700">Bidders (optional)</p>
            <p className="mt-0.5 text-xs text-slate-500">Add each company that bid and its amount in rupees. They are ranked lowest first: L1, L2, L3 and so on. The awardee is chosen below.</p>
            <ul className="mt-2 space-y-2">
              {rows.map((r, i) => {
                const rank = rankOf(i);
                return (
                  <li key={i} className="grid grid-cols-[3rem_1fr_9rem_auto] items-center gap-2 sm:grid-cols-[3rem_1fr_11rem_auto]">
                    <span className={`rounded-md px-2 py-2 text-center text-xs font-bold ${rank ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-400"}`} title="Rank by amount, lowest first">
                      {rank ? `L${rank}` : "—"}
                    </span>
                    <input aria-label={`Company ${i + 1}`} className={input.replace("mt-1 ", "")} value={r.company} maxLength={200} placeholder="Company name" onChange={(e) => setRow(i, { company: e.target.value })} />
                    <input aria-label={`Amount ${i + 1} in rupees`} className={input.replace("mt-1 ", "") + " text-right tabular-nums"} value={r.amount} inputMode="numeric" maxLength={20} placeholder="Amount (₹)" onChange={(e) => setRow(i, { amount: e.target.value })} />
                    <button type="button" className={btn} onClick={() => removeRow(i)} aria-label={`Remove bidder ${i + 1}`}>
                      Remove
                    </button>
                  </li>
                );
              })}
            </ul>
            <button type="button" className={`${btn} mt-2`} onClick={() => setRows((x) => [...x, { company: "", amount: "" }])}>
              + Add bidder
            </button>
          </div>
          <label className="block text-sm font-medium text-slate-700">
            Awardee (won by)
            <select className={input} value={winnerChoice} onChange={(e) => chooseWinner(e.target.value)}>
              <option value="">Lowest bidder (L1)</option>
              {named.map((n) => (
                <option key={n} value={n}>
                  {n}
                  {rankByName[n] ? ` (L${rankByName[n]})` : ""}
                </option>
              ))}
              <option value={OTHER}>Another company, not in the bidders</option>
            </select>
          </label>
          {winnerChoice === OTHER ? field("awarded_to", "Awardee company name", { required: true, placeholder: "Company that won the work", maxLength: 200 }) : <div className="hidden sm:block" />}
          <div className="sm:col-span-2">{field("source_url", "Link to the award notice", { placeholder: "https://eprocure.gov.in/...", maxLength: 500, hint: "Shown on the public page so readers can check the source." })}</div>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Note (optional)
            <textarea className={input} rows={3} maxLength={1500} value={form.summary} onChange={(e) => set("summary", e.target.value)} placeholder="Plain words about the work or the award." />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} onClick={() => { publishNext.current = false; }} className="rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50">
            {busy ? "Saving..." : editing ? "Save changes" : "Save as draft"}
          </button>
          <button
            type="submit"
            disabled={busy}
            onClick={() => {
              publishNext.current = true; // the form checks its required fields, then submits and publishes
            }}
            className="rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {busy ? "Saving..." : "Save and publish"}
          </button>
          <button type="button" className="inline-flex items-center gap-1.5 rounded-full border border-slate-400 bg-white px-5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50" onClick={openPreview}>
            <Eye className="h-4 w-4" aria-hidden /> Preview
          </button>
          {editing && (
            <button type="button" className={btn} onClick={() => { setEditing(null); setForm(EMPTY); setRows(EMPTY_ROWS); setWinnerChoice(""); }}>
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
                <>
                  <Link className={btn} href={`/admin/preview/award/${a.slug}`} target="_blank">
                    Preview
                  </Link>
                  <button className={btn + " border-emerald-500 text-emerald-800"} disabled={busy} onClick={() => send({ action: "publish", id: a.id }, "Published. It is on the Tender Award Results page now.")}>
                    Publish
                  </button>
                </>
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
