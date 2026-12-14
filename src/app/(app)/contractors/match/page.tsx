import type { Metadata } from "next";
import Link from "next/link";
import { matchDirectory } from "@/lib/contractor-match";
import { parseMatchRequest, LEVEL_CHOICES } from "@/lib/contractor-match-request";
import type { MatchResult } from "@/lib/contractor-match-core";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Contractor Match: find the best-qualified contractor for your project | Bidcore",
  description: "Say what work, where and how big. Bidcore ranks verified contractors as Best match, Second best and Third best, and shows what is missing for the rest.",
  alternates: { canonical: "/contractors/match" },
};

type SP = Record<string, string | string[] | undefined>;
const val = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] : v) ?? "";
const input = "w-full rounded-md border border-slate-300 px-3 py-2 text-sm";
const labelCls = "block text-sm font-semibold text-slate-700";

function Level({ name, sp, fallback }: { name: string; sp: SP; fallback: string }) {
  return (
    <select name={name} defaultValue={val(sp[name]) || fallback} className="rounded-md border border-slate-300 px-2 py-2 text-sm" aria-label="How important">
      {LEVEL_CHOICES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
    </select>
  );
}

const BADGE: Record<string, string> = { eligible: "bg-emerald-50 text-emerald-800 border-emerald-200", potential: "bg-amber-50 text-amber-800 border-amber-200", not_eligible: "bg-rose-50 text-rose-800 border-rose-200" };

function Card({ r }: { r: MatchResult }) {
  return (
    <li className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{r.rank ? `${r.rank}. ${r.label}` : r.label}</p>
          <Link href={`/contractor/${r.id}`} className="text-lg font-semibold text-brand-navy hover:underline">{r.name}</Link>
          {r.verified && <span className="ml-2 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-800">Verified</span>}
        </div>
        <div className="text-right">
          <p className="text-3xl font-bold text-slate-900">{Math.round(r.score)}%</p>
          <p className="text-xs text-slate-500">Evidence {Math.round(r.evidence)}%</p>
        </div>
      </div>
      <p className={`mt-3 inline-block rounded border px-2 py-1 text-xs font-semibold ${BADGE[r.group]}`}>{r.label}</p>
      <p className="mt-2 text-sm text-slate-700">{r.reason}</p>
      {r.coverage !== null && <p className="mt-1 text-xs text-slate-500">Requested work covered: {r.coverage}% · Jaccard similarity {r.jaccard}%</p>}
      <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        {r.matched.length > 0 && <List title="Matched" tone="text-emerald-800" items={r.matched} />}
        {r.partial.length > 0 && <List title="Partly matched" tone="text-amber-800" items={r.partial} />}
        {r.missing.length > 0 && <List title="Not yet confirmed" tone="text-slate-600" items={r.missing} />}
        {r.failed.length > 0 && <List title="Failed" tone="text-rose-800" items={r.failed} />}
      </div>
      {r.gaps.length > 0 && <p className="mt-3 text-xs text-slate-600"><strong>Qualification gaps:</strong> {r.gaps.join("; ")}</p>}
      {r.relevant_projects.length > 0 && <p className="mt-1 text-xs text-slate-600"><strong>Relevant projects:</strong> {r.relevant_projects.join("; ")}</p>}
    </li>
  );
}

function List({ title, items, tone }: { title: string; items: string[]; tone: string }) {
  return (
    <div>
      <p className={`text-xs font-semibold uppercase ${tone}`}>{title}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-700">{items.map((x) => <li key={x}>{x}</li>)}</ul>
    </div>
  );
}

export default async function MatchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const req = parseMatchRequest(sp);
  const asked = Object.keys(req).length > 0;
  const res = asked ? await matchDirectory(req) : null;
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-slate-900">Contractor Match</h1>
      <p className="mt-1 text-sm text-slate-600">Say what you need. Companies that meet every Mandatory requirement are ranked Best, Second best and Third best; the rest are shown with what is missing. Missing information is never counted as a match.</p>
      <form method="get" className="mt-5 grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="work">Work required (separate several with commas)</label>
          <div className="mt-1 flex gap-2">
            <input id="work" name="work" defaultValue={val(sp.work)} placeholder="e.g. Electrical, HVAC" className={input} />
            <select name="work_mode" defaultValue={val(sp.work_mode) || "any"} className="rounded-md border border-slate-300 px-2 py-2 text-sm" aria-label="Any or all">
              <option value="any">any of these</option>
              <option value="all">all of these</option>
            </select>
            <Level name="work_level" sp={sp} fallback="mandatory" />
          </div>
        </div>
        <div>
          <label className={labelCls} htmlFor="state">State</label>
          <input id="state" name="state" defaultValue={val(sp.state)} placeholder="e.g. Tamil Nadu" className={`${input} mt-1`} />
        </div>
        <div>
          <label className={labelCls} htmlFor="city">City</label>
          <div className="mt-1 flex gap-2">
            <input id="city" name="city" defaultValue={val(sp.city)} placeholder="e.g. Chennai" className={input} />
            <Level name="geo_level" sp={sp} fallback="preferred" />
          </div>
        </div>
        <div>
          <label className={labelCls} htmlFor="exp">Similar project experience</label>
          <div className="mt-1 flex gap-2">
            <input id="exp" name="exp" defaultValue={val(sp.exp)} placeholder="e.g. industrial, hospital" className={input} />
            <Level name="exp_level" sp={sp} fallback="preferred" />
          </div>
        </div>
        <div>
          <label className={labelCls} htmlFor="value">Project value, ₹ crore (largest the company can handle)</label>
          <div className="mt-1 flex gap-2">
            <input id="value" name="value" inputMode="decimal" defaultValue={val(sp.value)} placeholder="e.g. 5" className={input} />
            <Level name="capacity_level" sp={sp} fallback="mandatory" />
          </div>
        </div>
        <div>
          <label className={labelCls} htmlFor="cert">Licence or certification</label>
          <div className="mt-1 flex gap-2">
            <input id="cert" name="cert" defaultValue={val(sp.cert)} placeholder="e.g. ISO 9001" className={input} />
            <Level name="cert_level" sp={sp} fallback="mandatory" />
          </div>
        </div>
        <div>
          <label className={labelCls}>Verified by Bidcore</label>
          <div className="mt-1"><Level name="verified_level" sp={sp} fallback="off" /></div>
        </div>
        <div className="sm:col-span-2"><button type="submit" className="rounded-md bg-brand-accent px-5 py-2 text-sm font-semibold text-white hover:bg-brand-accent-light">Find the best match</button></div>
      </form>

      {asked && !res?.ok && <p className="mt-6 text-sm text-rose-700">The directory is temporarily unavailable. Try again in a moment.</p>}
      {res?.ok && (
        <section className="mt-6" aria-live="polite">
          <p className="text-sm text-slate-600">
            {res.data.considered} companies examined: <strong>{res.data.counts.eligible}</strong> fully eligible, <strong>{res.data.counts.potential}</strong> potentially eligible, <strong>{res.data.counts.not_eligible}</strong> not eligible.
          </p>
          {res.data.counts.eligible === 0 && <p className="mt-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">No company satisfies every Mandatory requirement yet. The closest alternatives are listed below with what is missing.</p>}
          <ul className="mt-4 space-y-3">{res.data.results.map((r) => <Card key={r.id} r={r} />)}</ul>
          {res.data.not_eligible.length > 0 && (
            <details className="mt-6">
              <summary className="cursor-pointer text-sm font-semibold text-slate-700">Not eligible ({res.data.counts.not_eligible}) and why</summary>
              <ul className="mt-3 space-y-3">{res.data.not_eligible.map((r) => <Card key={r.id} r={r} />)}</ul>
            </details>
          )}
          <p className="mt-6 text-xs text-slate-500">Algorithm {res.data.version}: a fixed, documented calculation (no AI decides who is eligible). The same search with the same data always gives the same order.</p>
        </section>
      )}
    </div>
  );
}
