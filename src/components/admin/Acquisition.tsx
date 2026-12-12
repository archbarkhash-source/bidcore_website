"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Mail, MessageCircle } from "lucide-react";
import { CHANNEL_LABELS, SHARE_TARGETS, adminShare, type Channel } from "@/lib/acquisition-core";

// The admin's acquisition dashboard: how many joined and added a profile, through which channel, and the links to share the free listing. Talks only to /api/admin/acquisition.
type Period = 1 | 7 | 30 | 0;
interface Report {
  period: Period;
  kpis: Record<"signups" | "signupsTenderConnect" | "profiles" | "profilesByMembers" | "tcAccounts" | "tcTrial" | "tcLicensed" | "tcWeb" | "trialsStarted" | "invitesSent" | "invitedJoined" | "completionRequests", number>;
  totals: { members: number; membersWithProfile: number; companies: number; verified: number; avgCompletion: number };
  channels: { channel: Channel; signups: number; profiles: number; tenderConnect: number }[];
  daily: { day: string; signups: number; profiles: number; tenderConnect: number }[];
  recent: { name: string; company: string; at: string; channel: Channel; platform: string; via: string | null; hasProfile: boolean }[];
}

const PERIODS: { value: Period; label: string }[] = [
  { value: 1, label: "Today" },
  { value: 7, label: "Last 7 days" },
  { value: 30, label: "Last 30 days" },
  { value: 0, label: "All time" },
];
const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const tile = "flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50";
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "-");

function Kpi({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold text-slate-900">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export default function Acquisition({ site }: { site: string }) {
  const [period, setPeriod] = useState<Period>(1);
  const [r, setR] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  const [target, setTarget] = useState<string>(SHARE_TARGETS[0].value);
  const [message, setMessage] = useState("Create a free company profile on Bidcore: be found by builders and developers, and get tender invitations.");
  const [copied, setCopied] = useState("");

  const load = useCallback(
    (p: Period) =>
      fetch(`/api/admin/acquisition?period=${p}`, { cache: "no-store" })
        .then((x) => {
          if (!x.ok) throw new Error("not ok");
          return x.json() as Promise<Report>;
        })
        .then((j) => {
          setR(j);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [],
  );
  useEffect(() => {
    void load(period);
  }, [period, load]);

  const share = adminShare(site, target, message);
  async function copy(what: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      /* the text is on screen to select */
    }
  }
  const peak = Math.max(1, ...(r?.daily.map((d) => Math.max(d.signups, d.profiles, d.tenderConnect)) ?? [1]));
  const maxCh = Math.max(1, ...(r?.channels.map((c) => c.signups + c.profiles + c.tenderConnect) ?? [1]));
  const label = PERIODS.find((p) => p.value === period)?.label.toLowerCase();

  return (
    <div className="mt-4 space-y-8">
      <section aria-labelledby="share-h" className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 id="share-h" className="text-base font-semibold text-slate-900">Share the free listing</h2>
        <p className="mt-1 text-sm text-slate-600">Each button makes a link of its own, so the dashboard shows which channel brought the sign-ups.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium text-slate-600">
            Where the link opens
            <select className={input} value={target} onChange={(e) => setTarget(e.target.value)}>
              {SHARE_TARGETS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">
            Your message
            <textarea rows={2} maxLength={300} className={input} value={message} onChange={(e) => setMessage(e.target.value)} />
          </label>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <a href={share.whatsapp} target="_blank" rel="noopener noreferrer" className={tile}>
            <MessageCircle className="h-4 w-4 text-emerald-600" aria-hidden /> WhatsApp
          </a>
          <button type="button" className={tile} onClick={() => { void copy("linkedin", share.linkedinMessage); window.open(share.linkedin, "_blank", "noopener,noreferrer"); }}>
            <span aria-hidden className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] bg-sky-700 text-[9px] font-bold leading-none text-white">in</span> LinkedIn
          </button>
          <a href={share.email} className={tile}>
            <Mail className="h-4 w-4 text-slate-600" aria-hidden /> E-mail
          </a>
          <button type="button" className={tile} onClick={() => copy("link", share.link)}>
            {copied === "link" ? <Check className="h-4 w-4 text-emerald-600" aria-hidden /> : <Copy className="h-4 w-4 text-slate-600" aria-hidden />} {copied === "link" ? "Link copied" : "Copy direct link"}
          </button>
        </div>
        <p className="mt-2 break-all text-xs text-slate-500">
          {share.link}
          {copied === "linkedin" ? " · message copied for LinkedIn" : ""}
        </p>
        <p className="mt-1 text-xs text-slate-500">LinkedIn only takes a link, so the message is copied for you to paste into a LinkedIn message.</p>
      </section>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Period">
        {PERIODS.map((p) => (
          <button key={p.value} type="button" aria-pressed={period === p.value} onClick={() => setPeriod(p.value)} className={`rounded-full px-4 py-1.5 text-sm font-medium ${period === p.value ? "bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>
            {p.label}
          </button>
        ))}
        <span className="text-xs text-slate-500">Days are Indian days.</span>
      </div>
      {failed && <p className="text-sm text-red-700">The numbers could not be loaded. Check that you are signed in and try again.</p>}
      {!r && !failed && <p className="text-sm text-slate-500">Loading...</p>}

      {r && (
        <>
          <section aria-label="Key numbers" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label={`New members, ${label}`} value={r.kpis.signups} sub={`${r.kpis.signupsTenderConnect} signed up for Tender Connect`} />
            <Kpi label={`Company profiles added, ${label}`} value={r.kpis.profiles} sub={`${r.kpis.profilesByMembers} by members, ${r.kpis.profiles - r.kpis.profilesByMembers} by Bidcore`} />
            <Kpi label={`Tender Connect accounts, ${label}`} value={r.kpis.tcAccounts} sub={`${r.kpis.tcTrial} free trial · ${r.kpis.tcLicensed} licensed · ${r.kpis.tcWeb} web only`} />
            <Kpi label={`Free trials started, ${label}`} value={r.kpis.trialsStarted} />
            <Kpi label="Members with a company profile" value={pct(r.totals.membersWithProfile, r.totals.members)} sub={`${r.totals.membersWithProfile} of ${r.totals.members} members`} />
            <Kpi label="Average profile completion" value={`${r.totals.avgCompletion}%`} sub={`${r.totals.companies} listed companies`} />
            <Kpi label="Verified companies" value={r.totals.verified} sub={pct(r.totals.verified, r.totals.companies) + " of listed companies"} />
            <Kpi label={`Invitations, ${label}`} value={r.kpis.invitesSent} sub={`${r.kpis.invitedJoined} joined through a member's link · ${r.kpis.completionRequests} profile requests e-mailed`} />
          </section>

          <section aria-labelledby="ch-h">
            <h2 id="ch-h" className="text-base font-semibold text-slate-900">By channel, {label}</h2>
            {r.channels.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">Nothing in this period yet.</p>
            ) : (
              <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Channel</th>
                      <th className="px-3 py-2 text-right">New members</th>
                      <th className="px-3 py-2 text-right">Profiles added</th>
                      <th className="px-3 py-2 text-right">Tender Connect</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {r.channels.map((c) => (
                      <tr key={c.channel} className="border-t border-slate-100">
                        <td className="px-3 py-2 font-medium text-slate-900">{CHANNEL_LABELS[c.channel]}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{c.signups}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{c.profiles}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{c.tenderConnect}</td>
                        <td className="w-48 px-3 py-2">
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full bg-slate-900" style={{ width: `${((c.signups + c.profiles + c.tenderConnect) / maxCh) * 100}%` }} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-2 text-xs text-slate-500">
              The channel is remembered from the link a person came by. Members who joined before this dashboard was added, and people who typed the address or came from a bookmark, are under “Direct / not known”.
              Profiles of companies Bidcore added itself are not in the table.
            </p>
          </section>

          <section aria-labelledby="day-h">
            <h2 id="day-h" className="text-base font-semibold text-slate-900">Last 14 days</h2>
            <div className="mt-2 rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-slate-900" /> New members</span>
                <span className="inline-flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Profiles added</span>
                <span className="inline-flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-500" /> Tender Connect accounts</span>
              </div>
              <ul className="mt-3 space-y-1.5">
                {r.daily.map((d) => (
                  <li key={d.day} className="grid grid-cols-[4.5rem_1fr_6rem] items-center gap-2 text-xs">
                    <span className="text-slate-500">{new Date(d.day).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                    <span className="flex flex-col gap-0.5" aria-hidden>
                      <i className="block h-1.5 rounded-sm bg-slate-900" style={{ width: `${(d.signups / peak) * 100}%` }} />
                      <i className="block h-1.5 rounded-sm bg-emerald-500" style={{ width: `${(d.profiles / peak) * 100}%` }} />
                      <i className="block h-1.5 rounded-sm bg-amber-500" style={{ width: `${(d.tenderConnect / peak) * 100}%` }} />
                    </span>
                    <span className="tabular-nums text-slate-700">{d.signups} · {d.profiles} · {d.tenderConnect}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section aria-labelledby="recent-h">
            <h2 id="recent-h" className="text-base font-semibold text-slate-900">Newest members</h2>
            <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
              {r.recent.map((m, i) => (
                <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                  <span className="font-medium text-slate-900">{m.name}</span>
                  <span className="text-slate-600">{m.company}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{CHANNEL_LABELS[m.channel]}{m.via ? ` · shared by ${m.via}` : ""}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{m.platform === "tender_connect" ? "Tender Connect" : "Website"}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${m.hasProfile ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{m.hasProfile ? "Profile added" : "No profile yet"}</span>
                  <span className="ml-auto text-xs text-slate-500">{when(m.at)}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
