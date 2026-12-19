"use client";

import { useCallback, useEffect, useState } from "react";
import { CHANNELS, CHANNEL_LABELS, PERIODS, type Channel, type Period } from "@/lib/acquisition-core";

// The admin's acquisition dashboard: how many joined and added a profile, and through which channel. (The messages and links to share the free listing are on the separate Outreach screen.) Talks only to /api/admin/acquisition.
interface Top {
  value: string;
  n: number;
}
interface Details {
  landing: Top[];
  referrers: Top[];
  campaigns: Top[];
  devices: Top[];
  browsers: Top[];
  systems: Top[];
  countries: Top[];
  regions: Top[];
  cities: Top[];
  signupPages: Top[];
  inviters: Top[];
  speed: { tracked: number; sameDay: number; withinWeek: number; medianHours: number | null };
  funnel: { signups: number; withProfile: number; tenderConnect: number; verified: number };
}
interface Member {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  joinedAt: string;
  channel: Channel;
  via: string | null;
  platform: string;
  invitedBy: string | null;
  landing: string | null;
  firstSeenAt: string | null;
  referrer: string | null;
  campaign: string | null;
  device: string | null;
  browser: string | null;
  os: string | null;
  place: string | null;
  signupPage: string | null;
  hasProfile: boolean;
  profileSlug: string | null;
  profileId: number | null;
  profileDeleted: boolean;
  tenderConnect: boolean;
  verified: boolean;
  tracked: boolean;
}
interface Report {
  period: Period;
  kpis: Record<"signups" | "signupsTenderConnect" | "profiles" | "profilesByMembers" | "tcAccounts" | "tcTrial" | "tcLicensed" | "tcWeb" | "trialsStarted" | "invitesSent" | "invitedJoined" | "completionRequests", number>;
  totals: { members: number; membersWithProfile: number; companies: number; verified: number; avgCompletion: number };
  channels: { channel: Channel; signups: number; profiles: number; tenderConnect: number }[];
  series: { unit: "day" | "month"; points: { key: string; signups: number; profiles: number; tenderConnect: number }[] };
  recent: { name: string; company: string; at: string; channel: Channel; platform: string; via: string | null; hasProfile: boolean }[];
  details: Details;
  usage?: Usage;
}
interface Usage {
  software: { downloads: number; downloaders: number; downloadsAll: number; trialsStarted: number; trialsAll: number; installsSeen: number; active7: number; active30: number; versions: Top[]; tendersPublished: number; tendersAll: number };
  directory: { enquiries: number; enquirers: number; enquiriesAll: number; companiesEnquired: number; topCompanies: Top[]; contactViews: number; contactViewers: number };
}

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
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

// One small column chart: a bar per day (or per month), its number above it, the day or month below. Each chart has its own height scale, so a quiet metric is still readable.
function DayChart({ title, hint, color, unit, days }: { title: string; hint: string; color: string; unit: "day" | "month"; days: { day: string; n: number }[] }) {
  const total = days.reduce((n, d) => n + d.n, 0);
  const top = Math.max(1, ...days.map((d) => d.n));
  const name = (d: string) => (unit === "day" ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : new Date(d).toLocaleDateString("en-IN", { month: "long", year: "numeric" }));
  const tick = (d: string) => (unit === "day" ? String(new Date(d).getDate()) : new Date(d).toLocaleDateString("en-IN", { month: "short" }).slice(0, 3));
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <p className="text-xs text-slate-500">{hint}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-900">
        {total} <span className="text-sm font-normal text-slate-500">in {days.length} {unit === "day" ? "days" : "months"}</span>
      </p>
      <div className="mt-3 flex h-28 items-end gap-1 border-b border-slate-200" role="img" aria-label={`${title}: ${days.map((d) => `${name(d.day)} ${d.n}`).join(", ")}`}>
        {days.map((d) => (
          <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end" title={`${name(d.day)}: ${d.n}`}>
            {d.n > 0 && <span className="mb-0.5 text-[10px] font-semibold leading-none text-slate-700">{d.n}</span>}
            <div className={`w-full rounded-t ${d.n > 0 ? color : ""}`} style={{ height: d.n > 0 ? `${Math.max((d.n / top) * 85, 6)}%` : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1">
        {days.map((d) => (
          <span key={d.day} className="flex-1 text-center text-[10px] text-slate-500">
            {tick(d.day)}
          </span>
        ))}
      </div>
      <p className="mt-1 text-center text-[11px] text-slate-500">
        {unit === "day" ? "Day of the month, " : "Month, "}
        {name(days[0].day)} to {name(days[days.length - 1].day)}
      </p>
    </div>
  );
}

// A ranked list: what the most common answers are, with a bar for how many.
function TopTable({ title, hint, rows, shown }: { title: string; hint: string; rows: Top[]; shown?: (v: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <p className="text-xs text-slate-500">{hint}</p>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Nothing yet.</p>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {rows.map((r) => (
            <li key={r.value} className="text-xs">
              <div className="flex justify-between gap-2">
                <span className="truncate text-slate-800" title={r.value}>
                  {shown ? shown(r.value) : r.value}
                </span>
                <span className="font-semibold tabular-nums text-slate-900">{r.n}</span>
              </div>
              <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full bg-slate-700" style={{ width: `${(r.n / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Every member who joined in the period with their whole journey: where they came from, what they opened first, their device and place, and what they have done since.
function Journeys({ period }: { period: Period }) {
  const [channel, setChannel] = useState("");
  const [q, setQ] = useState("");
  const [list, setList] = useState<Member[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null); // the member whose profile the admin is about to delete
  const [busyId, setBusyId] = useState<string | null>(null);
  const [removeMsg, setRemoveMsg] = useState<{ id: string; ok: boolean; text: string } | null>(null);
  const [reload, setReload] = useState(0);
  // Deletes the member's company profile (not the member's sign-in account) through the same admin action as Company verification > Remove from database.
  async function removeProfile(m: Member) {
    if (!m.profileId) return;
    setBusyId(m.id);
    setRemoveMsg(null);
    try {
      const r = await fetch("/api/admin/companies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "remove", id: m.profileId, confirm: true }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (r.ok) {
        setRemoving(null);
        setRemoveMsg({ id: m.id, ok: true, text: "The company profile was deleted." });
        setReload((n) => n + 1);
      } else setRemoveMsg({ id: m.id, ok: false, text: j.error ?? "That did not work." });
    } catch {
      setRemoveMsg({ id: m.id, ok: false, text: "That did not work. Check your connection and try again." });
    } finally {
      setBusyId(null);
    }
  }
  useEffect(() => {
    const t = setTimeout(() => {
      fetch(`/api/admin/acquisition?view=members&period=${period}&channel=${channel}&q=${encodeURIComponent(q)}`, { cache: "no-store" })
        .then((x) => (x.ok ? (x.json() as Promise<{ members: Member[] }>) : { members: [] }))
        .then((j) => setList(j.members))
        .catch(() => setList([]));
    }, 250);
    return () => clearTimeout(t);
  }, [period, channel, q, reload]);
  const row = (k: string, v: string | null) => (
    <div>
      <dt className="text-slate-500">{k}</dt>
      <dd className="break-words text-slate-900">{v || "not known"}</dd>
    </div>
  );
  return (
    <section aria-labelledby="journey-h">
      <h2 id="journey-h" className="text-base font-semibold text-slate-900">Members and how each one came</h2>
      <div className="mt-2 flex flex-wrap gap-3">
        <label className="min-w-[14rem] flex-1 text-xs font-medium text-slate-600">
          Search
          <input type="search" className={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, company or e-mail" />
        </label>
        <label className="text-xs font-medium text-slate-600">
          Channel
          <select className={input} value={channel} onChange={(e) => setChannel(e.target.value)}>
            <option value="">All channels</option>
            {CHANNELS.map((c) => (
              <option key={c} value={c}>
                {CHANNEL_LABELS[c]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!list && <p className="mt-2 text-sm text-slate-500">Loading...</p>}
      {list && list.length === 0 && <p className="mt-2 text-sm text-slate-500">No member joined in this period{channel || q ? " with these filters" : ""}.</p>}
      <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
        {list?.map((m) => (
          <li key={m.id} className="px-3 py-2 text-sm">
            <button type="button" className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-left" aria-expanded={open === m.id} onClick={() => setOpen(open === m.id ? null : m.id)}>
              <span className="font-medium text-slate-900">{m.name}</span>
              <span className="text-slate-600">{m.company}</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{CHANNEL_LABELS[m.channel]}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs ${m.hasProfile ? "bg-emerald-50 text-emerald-700" : m.profileDeleted ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>{m.hasProfile ? "Profile added" : m.profileDeleted ? "Profile deleted" : "No profile yet"}</span>
              {m.tenderConnect && <span className="rounded-full bg-slate-900 px-2 py-0.5 text-xs text-white">Tender Connect</span>}
              {m.verified && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">Verified</span>}
              <span className="ml-auto text-xs text-slate-500">{when(m.joinedAt)} {open === m.id ? "▲" : "▼"}</span>
            </button>
            {open === m.id && (
              <dl className="mt-3 grid gap-x-6 gap-y-2 rounded-md bg-slate-50 p-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                {row("E-mail", m.email)}
                {row("Phone", m.phone)}
                {row("Joined", when(m.joinedAt))}
                {row("Channel", m.tracked ? `${CHANNEL_LABELS[m.channel]}${m.via ? `, shared by ${m.via}` : ""}` : "Joined before tracking began")}
                {row("Invited by (member)", m.invitedBy)}
                {row("Came from site", m.referrer)}
                {row("Campaign", m.campaign)}
                {row("First page opened", m.landing)}
                {row("First visit", m.firstSeenAt ? when(m.firstSeenAt) : null)}
                {row("Signed up on", m.signupPage)}
                {row("Signed up for", m.platform === "tender_connect" ? "Tender Connect" : "The website")}
                {row("Device", [m.device, m.browser, m.os].filter(Boolean).join(" · "))}
                {row("Place", m.place)}
                {(m.profileSlug || m.profileId) && (
                  <div className="sm:col-span-2 lg:col-span-3">
                    {m.profileSlug && (
                      <a href={`/contractor/${m.profileSlug}`} target="_blank" rel="noreferrer" className="inline-block rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50">
                        View profile
                      </a>
                    )}
                    <a href={`/admin/verification?q=${encodeURIComponent(m.company)}`} className="ml-2 inline-block rounded-md border border-emerald-500 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100">
                      Verify profile
                    </a>
                    {m.profileId && removing !== m.id && (
                      <button type="button" disabled={busyId === m.id} onClick={() => setRemoving(m.id)} className="ml-2 inline-block rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">
                        Delete profile
                      </button>
                    )}
                    {m.profileId && removing === m.id && (
                      <div className="mt-2 rounded-md border border-red-200 bg-red-50 p-2">
                        <p className="text-xs text-red-900">
                          Delete the company profile <b>{m.company}</b> from the database completely? The profile, logo, products and enquiries are removed and it disappears from the directory and the desktop programs at their next sync. The member&apos;s sign-in account stays. This cannot be undone.
                        </p>
                        <div className="mt-2 flex gap-2">
                          <button type="button" disabled={busyId === m.id} onClick={() => void removeProfile(m)} className="rounded-md border border-red-400 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">
                            Yes, delete it
                          </button>
                          <button type="button" onClick={() => setRemoving(null)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50">
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                    {removeMsg && removeMsg.id === m.id && <p className={`mt-2 text-xs ${removeMsg.ok ? "text-emerald-700" : "text-red-700"}`}>{removeMsg.text}</p>}
                  </div>
                )}
              </dl>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-500">The place comes from the visitor&apos;s network (country, state, city), not from their exact location, and their IP address is not kept.</p>
    </section>
  );
}

export default function Acquisition() {
  const [period, setPeriod] = useState<Period>("today");
  const [r, setR] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);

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

  const maxCh = Math.max(1, ...(r?.channels.map((c) => c.signups + c.profiles + c.tenderConnect) ?? [1]));
  const label = PERIODS.find((p) => p.key === period)?.label.toLowerCase() ?? "";

  return (
    <div className="mt-4 space-y-8">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Period">
        {PERIODS.map((p) => (
          <button key={p.key} type="button" aria-pressed={period === p.key} onClick={() => setPeriod(p.key)} className={`rounded-full px-4 py-1.5 text-sm font-medium ${period === p.key ? "bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>
            {p.label}
          </button>
        ))}
        <span className="text-xs text-slate-500">Indian time. “This week” starts on Monday.</span>
      </div>
      {failed && <p className="text-sm text-red-700">The numbers could not be loaded. Check that you are signed in and try again.</p>}
      {!r && !failed && <p className="text-sm text-slate-500">Loading...</p>}

      {r && (
        <>
          <section aria-label="Key numbers" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Kpi label="Companies in the directory" value={r.totals.companies} sub={`${r.totals.verified} verified · listed on Find Contractors`} />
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
            <h2 id="day-h" className="text-base font-semibold text-slate-900">{r.series.unit === "day" ? `Day by day, last ${r.series.points.length} days` : "Month by month, last 12 months"}</h2>
            <p className="mt-1 text-sm text-slate-600">
              Each bar is one {r.series.unit}. The number above a bar is how many in that {r.series.unit}; a {r.series.unit} with no bar had none. The newest is on the right.
            </p>
            <div className="mt-3 grid gap-4 lg:grid-cols-3">
              <DayChart title="New members" hint="People who created a Bidcore account" color="bg-slate-900" unit={r.series.unit} days={r.series.points.map((d) => ({ day: d.key, n: d.signups }))} />
              <DayChart title="Company profiles added" hint="Companies added to the directory" color="bg-emerald-500" unit={r.series.unit} days={r.series.points.map((d) => ({ day: d.key, n: d.profiles }))} />
              <DayChart title="Tender Connect accounts" hint="Companies that started using Tender Connect" color="bg-amber-500" unit={r.series.unit} days={r.series.points.map((d) => ({ day: d.key, n: d.tenderConnect }))} />
            </div>
          </section>

          <section aria-labelledby="where-h">
            <h2 id="where-h" className="text-base font-semibold text-slate-900">Where people come from and how, {label}</h2>
            <p className="mt-1 text-sm text-slate-600">For the members who joined in this period. “(not known)” means the visitor did not give that detail, or joined before tracking began.</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <TopTable title="Site they came from" hint="The website that sent them" rows={r.details.referrers} />
              <TopTable title="First page they opened" hint="Where they landed on Bidcore" rows={r.details.landing} />
              <TopTable title="Campaign" hint="The campaign or medium named in the link" rows={r.details.campaigns} />
              <TopTable title="Sign-up page" hint="The page they finished joining on" rows={r.details.signupPages} />
              <TopTable title="Members who brought people" hint="Invitations by members that led to a sign-up" rows={r.details.inviters} />
              <TopTable title="Device" hint="Phone, tablet or computer" rows={r.details.devices} />
              <TopTable title="Browser" hint="What they use to open Bidcore" rows={r.details.browsers} />
              <TopTable title="System" hint="Android, iPhone, Windows..." rows={r.details.systems} />
              <TopTable title="Country" hint="From the visitor's network" rows={r.details.countries} />
              <TopTable title="State" hint="From the visitor's network" rows={r.details.regions} />
              <TopTable title="City" hint="From the visitor's network" rows={r.details.cities} />
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-sm font-semibold text-slate-900">What happened after they joined</p>
                <p className="text-xs text-slate-500">Of the {r.details.funnel.signups} who joined</p>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-800">
                  <li className="flex justify-between"><span>Added a company profile</span><span className="font-semibold tabular-nums">{r.details.funnel.withProfile} ({pct(r.details.funnel.withProfile, r.details.funnel.signups)})</span></li>
                  <li className="flex justify-between"><span>Use Tender Connect</span><span className="font-semibold tabular-nums">{r.details.funnel.tenderConnect} ({pct(r.details.funnel.tenderConnect, r.details.funnel.signups)})</span></li>
                  <li className="flex justify-between"><span>Verified by Bidcore</span><span className="font-semibold tabular-nums">{r.details.funnel.verified} ({pct(r.details.funnel.verified, r.details.funnel.signups)})</span></li>
                </ul>
                <p className="mt-3 text-sm font-semibold text-slate-900">How fast they joined</p>
                {r.details.speed.tracked === 0 ? (
                  <p className="mt-1 text-xs text-slate-500">Not known yet: it is measured from each person&apos;s first visit.</p>
                ) : (
                  <ul className="mt-1 space-y-1 text-xs text-slate-800">
                    <li>Joined on the day of their first visit: {r.details.speed.sameDay} of {r.details.speed.tracked}</li>
                    <li>Within a week: {r.details.speed.withinWeek} of {r.details.speed.tracked}</li>
                    {r.details.speed.medianHours !== null && <li>Typical time from first visit to joining: {r.details.speed.medianHours < 1 ? "under an hour" : `${r.details.speed.medianHours} hours`}</li>}
                  </ul>
                )}
              </div>
            </div>
          </section>

          {r.usage && (
            <section aria-labelledby="use-h">
              <h2 id="use-h" className="text-base font-semibold text-slate-900">Software and directory use, {label}</h2>
              <p className="mt-1 text-sm text-slate-600">
                What this website records after people arrive. The programs never send what is inside a project, so &quot;used on real work&quot; is judged from tenders published from the program and from computers that keep connecting.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Kpi label={`Installer downloads, ${label}`} value={r.usage.software.downloads} sub={`${r.usage.software.downloaders} different members · ${r.usage.software.downloadsAll} all time`} />
                <Kpi label={`Free trials registered, ${label}`} value={r.usage.software.trialsStarted} sub={`${r.usage.software.trialsAll} all time (counted when the program is opened with internet)`} />
                <Kpi label="Computers seen using the program" value={r.usage.software.installsSeen} sub={`${r.usage.software.active7} in the last 7 days · ${r.usage.software.active30} in the last 30 days`} />
                <Kpi label={`Tenders published from the program, ${label}`} value={r.usage.software.tendersPublished} sub={`${r.usage.software.tendersAll} all time · the sign that it is used on real work`} />
                <Kpi label={`Enquiries sent to companies, ${label}`} value={r.usage.directory.enquiries} sub={`${r.usage.directory.enquirers} different members · ${r.usage.directory.companiesEnquired} companies · ${r.usage.directory.enquiriesAll} all time`} />
                <Kpi label={`Company contact details opened, ${label}`} value={r.usage.directory.contactViews} sub={`${r.usage.directory.contactViewers} different members`} />
                <TopTable title="Companies enquired most" hint={`Enquiries sent, ${label}`} rows={r.usage.directory.topCompanies} />
                <TopTable title="Program versions in use" hint="Computers seen in the last 30 days" rows={r.usage.software.versions} />
              </div>
              <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Not recorded yet, so not shown: how many people press the Download / Sign-up button without finishing, and how many people search the contractor directory. Adding them needs a small anonymous event log on the website (a new table).
              </p>
            </section>
          )}

          <Journeys period={period} />

        </>
      )}
    </div>
  );
}
