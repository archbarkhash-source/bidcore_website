"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import CompanyFilterBar from "@/components/admin/CompanyFilterBar";
import CompanyActions from "@/components/admin/CompanyActions";
import MailComposer from "@/components/admin/MailComposer";
import StandardMail from "@/components/admin/StandardMail";
import { COMPANY_SORTS, NO_FILTER, companyFilterQuery, type CompanyFilter } from "@/lib/admin-companies-core";

// The admin's profile completion screen. Talks only to /api/admin/completion.
interface Row {
  id: number;
  slug: string;
  name: string;
  type: string;
  city: string;
  state: string | null;
  member: boolean;
  verified: boolean;
  listed: boolean;
  hasEmail: boolean;
  percent: number;
  missing: string[];
  tips: { key: string; label: string; tip: string; gain: number }[];
  logo: boolean;
  products: number;
  tenderHidden: boolean;
  askedAt: string | null;
  askedTimes: number;
}
interface Report {
  rows: Row[];
  total: number;
  all: number;
  average: number;
  bands: { complete: number; high: number; mid: number; low: number };
}
interface Outcome {
  ok: boolean;
  text: string;
  skipped?: string[];
}

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");
const tone = (p: number) => (p >= 70 ? "bg-emerald-500" : p >= 40 ? "bg-amber-500" : "bg-red-500");

export default function ProfileCompletion() {
  const [report, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<CompanyFilter>(NO_FILTER);
  const [order, setOrder] = useState("least");
  const [below, setBelow] = useState("100");
  const [picked, setPicked] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<Outcome | null>(null);
  const [emails, setEmails] = useState("");
  const [now] = useState(() => Date.now());
  const [composing, setComposing] = useState<number | null>(null); // the company whose e-mail is open for editing
  const [rowOut, setRowOut] = useState<Record<number, { ok: boolean; text: string }>>({}); // the result, shown on the company's own row

  const load = useCallback(
    (f: CompanyFilter, b: string, o: string) =>
      fetch(`/api/admin/completion?${companyFilterQuery(f, { below: b, sort: o })}`, { cache: "no-store" })
        .then((r) => {
          if (!r.ok) throw new Error("not ok");
          return r.json() as Promise<Report>;
        })
        .then((j) => {
          setReport(j);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [],
  );
  useEffect(() => {
    const t = setTimeout(() => void load(filter, below, order), 300);
    return () => clearTimeout(t);
  }, [filter, below, order, load]);

  async function post(body: Record<string, unknown>): Promise<Record<string, unknown> | null> {
    setBusy(true);
    setOut(null);
    try {
      const r = await fetch("/api/admin/completion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = (await r.json().catch(() => ({}))) as Record<string, unknown> & { error?: string };
      if (!r.ok) {
        setOut({ ok: false, text: j.error ?? "It could not be sent." });
        return null;
      }
      return j;
    } finally {
      setBusy(false);
    }
  }

  async function ask(ids: number[]) {
    setRowOut((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !ids.includes(Number(k)))));
    const j = (await post({ action: "request", ids, note })) as { sent: { id: number }[]; skipped: { id: number; name: string; why: string }[] } | null;
    if (!j) return;
    const now = new Date().toISOString();
    const result: Record<number, { ok: boolean; text: string }> = {};
    for (const x of j.sent) result[x.id] = { ok: true, text: "E-mail sent to this company" };
    for (const x of j.skipped) result[x.id] = { ok: false, text: `Not sent: ${x.why}` };
    setRowOut((o) => ({ ...o, ...result }));
    // the row shows "E-mail sent" at once, without waiting for the list to reload
    setReport((r) => (r ? { ...r, rows: r.rows.map((x) => (j.sent.some((y) => y.id === x.id) ? { ...x, askedAt: now, askedTimes: x.askedTimes + 1 } : x)) } : r));
    setOut({ ok: j.sent.length > 0, text: j.sent.length ? `E-mail sent to ${j.sent.length} ${j.sent.length === 1 ? "company" : "companies"}.` : "No e-mail was sent.", skipped: j.skipped.map((x) => `${x.name || "A company"}: ${x.why}`) });
    setPicked([]);
    await load(filter, below, order);
  }

  async function invite() {
    const j = (await post({ action: "invite", emails, note })) as { sent: string[]; skipped: { text: string; why: string }[] } | null;
    if (!j) return;
    setOut({ ok: j.sent.length > 0, text: `Invited ${j.sent.length} ${j.sent.length === 1 ? "address" : "addresses"}.`, skipped: j.skipped.map((s) => `${s.text}: ${s.why}`) });
    if (j.sent.length) setEmails("");
  }

  const recent = (r: Row) => !!r.askedAt && now - new Date(r.askedAt).getTime() < 7 * 24 * 60 * 60 * 1000;
  const askable = (r: Row) => r.hasEmail && r.percent < 100 && !recent(r); // for a group: a company asked in the last 7 days is left out. One e-mail at a time can be sent again whenever
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 25 ? p : [...p, id]));

  return (
    <div className="mt-4 space-y-6">
      {report && (
        <div className="grid gap-3 sm:grid-cols-5">
          {[
            { label: "Average completion", value: `${report.average}%` },
            { label: "Complete (100%)", value: report.bands.complete },
            { label: "70 to 99%", value: report.bands.high },
            { label: "40 to 69%", value: report.bands.mid },
            { label: "Under 40%", value: report.bands.low },
          ].map((s) => (
            <div key={s.label} className="rounded-lg border border-slate-200 bg-white p-3">
              <p className="text-xs text-slate-500">{s.label}</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[18rem] flex-1">
          <CompanyFilterBar
            value={filter}
            onChange={setFilter}
            sort={order}
            onSort={setOrder}
            sorts={[{ value: "least", label: "Least complete first" }, { value: "most", label: "Most complete first" }, ...COMPANY_SORTS]}
          />
        </div>
        <label className="text-sm font-medium text-slate-700">
          Show
          <select className={input} value={below} onChange={(e) => setBelow(e.target.value)}>
            <option value="100">All incomplete profiles</option>
            <option value="70">Under 70%</option>
            <option value="40">Under 40%</option>
            <option value="101">Every company</option>
          </select>
        </label>
      </div>

      <StandardMail kind="completion" />

      <label className="block text-sm font-medium text-slate-700">
        Your message in the e-mail to the selected companies (optional)
        <textarea rows={2} maxLength={400} className={input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: Builders search by trade and city, so please add yours." />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50" disabled={busy || picked.length === 0} onClick={() => ask(picked)}>
          {busy ? "Sending..." : `E-mail ${picked.length || ""} selected`}
        </button>
        <button type="button" className={btn} onClick={() => setPicked(report?.rows.filter(askable).slice(0, 25).map((r) => r.id) ?? [])}>
          Select the first 25 that can be e-mailed
        </button>
        {picked.length > 0 && (
          <button type="button" className={btn} onClick={() => setPicked([])}>
            Clear
          </button>
        )}
        <span className="text-xs text-slate-500">Up to 25 at a time, using the standard text. A company is not asked again within 7 days in a group; to write to one company yourself, or to send again, use the button on its row.</span>
      </div>

      {out && (
        <div role="status" className={`fixed bottom-4 right-4 z-50 max-w-sm rounded-lg border bg-white p-3 text-sm shadow-lg ${out.ok ? "border-emerald-300 text-emerald-800" : "border-red-300 text-red-700"}`}>
          <button type="button" aria-label="Close" className="float-right ml-3 text-slate-400 hover:text-slate-700" onClick={() => setOut(null)}>
            ×
          </button>
          <p className="font-medium">{out.text}</p>
          {out.skipped && out.skipped.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-slate-600">
              {out.skipped.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {failed && <p className="text-sm text-red-700">The list could not be loaded. Check that you are signed in and try again.</p>}
      {report && (
        <p className="text-sm text-slate-500">
          {report.total} of {report.all} companies{report.total > report.rows.length ? ` (the ${report.rows.length} least complete are shown)` : ""}
        </p>
      )}

      <ul className="space-y-2">
        {report?.rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-start gap-3 rounded-lg border border-slate-200 bg-white p-3">
            <input type="checkbox" aria-label={`Select ${r.name}`} className="mt-1.5 h-4 w-4" disabled={!askable(r)} checked={picked.includes(r.id)} onChange={() => toggle(r.id)} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/contractor/${r.slug}`} target="_blank" className="font-medium text-slate-900 underline-offset-2 hover:underline">
                  {r.name}
                </Link>
                <span className="text-sm text-slate-500">{[r.city, r.state].filter(Boolean).join(", ")}</span>
                {r.member && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Member</span>}
                {r.verified && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">Verified</span>}
                {!r.listed && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800">Hidden</span>}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-2 w-40 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={r.percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${r.name} profile completion`}>
                  <div className={`h-full ${tone(r.percent)}`} style={{ width: `${r.percent}%` }} />
                </div>
                <span className="text-sm font-semibold text-slate-900">{r.percent}%</span>
                {r.askedAt && <span className="text-xs text-emerald-700">E-mail sent {day(r.askedAt)}{r.askedTimes > 1 ? ` (${r.askedTimes} times)` : ""}</span>}
              </div>
              {r.tips.length > 0 && (
                <details className="mt-1 text-xs text-slate-600">
                  <summary className="cursor-pointer font-medium text-slate-800">How to improve this profile ({r.tips.length} {r.tips.length === 1 ? "suggestion" : "suggestions"})</summary>
                  <ol className="mt-1 list-decimal space-y-1 pl-5">
                    {r.tips.map((t) => (
                      <li key={t.key}>
                        {t.tip} <span className="font-semibold text-emerald-700">+{t.gain}%</span>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
              <div className="mt-2">
                <CompanyActions
                  c={{ id: r.id, slug: r.slug, name: r.name, listed: r.listed, member: r.member, verified: r.verified, tender_hidden: r.tenderHidden, logo: r.logo, products: r.products }}
                  onChanged={() => void load(filter, below, order)}
                  onMessage={(m) => setOut({ ok: m.ok, text: m.text })}
                />
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              <button
                type="button"
                className={r.askedAt ? "rounded-md border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50" : btn}
                disabled={busy || r.percent >= 100}
                aria-expanded={composing === r.id}
                title={r.percent >= 100 ? "This profile is complete" : !r.hasEmail ? "No e-mail address on file: you can type one in" : "Opens the e-mail so you can change the address and the text before sending"}
                onClick={() => setComposing(composing === r.id ? null : r.id)}
              >
                {r.askedAt ? `Resend (sent ${day(r.askedAt)})` : "E-mail to complete"}
              </button>
              {rowOut[r.id] && (
                <span role="status" className={`max-w-[14rem] text-right text-xs font-medium ${rowOut[r.id].ok ? "text-emerald-700" : "text-red-700"}`}>
                  {rowOut[r.id].text}
                </span>
              )}
            </div>
            {composing === r.id && <MailComposer id={r.id} kind="completion" onClose={() => setComposing(null)} onSent={() => void load(filter, below, order)} />}
          </li>
        ))}
      </ul>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">Invite new companies to Tender Connect</h2>
        <p className="mt-1 text-sm text-slate-600">E-mail an invitation, in Bidcore&apos;s name, to contractors, suppliers and builders who are not on Bidcore yet. Company addresses only (up to 50 at a time).</p>
        <textarea rows={3} className={input} value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="contact@theircompany.com, accounts@another.in" />
        <button type="button" className="mt-3 rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50" disabled={busy || !emails.trim()} onClick={invite}>
          {busy ? "Sending..." : "Send invitations"}
        </button>
        <p className="mt-2 text-xs text-slate-500">
          To share the invitation on WhatsApp or LinkedIn, open the{" "}
          <Link href="/invite" target="_blank" className="underline">
            invite page
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
