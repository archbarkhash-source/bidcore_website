"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Mail, MessageCircle } from "lucide-react";
import { CHANNELS, CHANNEL_LABELS, PERIODS, SHARE_GROUPS, SHARE_TARGETS, adminShare, shareMessage, sharePost, shareSignOff, SHARE_COMMENT, type Channel, type Period } from "@/lib/acquisition-core";

// The admin's acquisition dashboard: how many joined and added a profile, through which channel, and the links to share the free listing. Talks only to /api/admin/acquisition.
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
}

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
  useEffect(() => {
    const t = setTimeout(() => {
      fetch(`/api/admin/acquisition?view=members&period=${period}&channel=${channel}&q=${encodeURIComponent(q)}`, { cache: "no-store" })
        .then((x) => (x.ok ? (x.json() as Promise<{ members: Member[] }>) : { members: [] }))
        .then((j) => setList(j.members))
        .catch(() => setList([]));
    }, 250);
    return () => clearTimeout(t);
  }, [period, channel, q]);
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
              <span className={`rounded-full px-2 py-0.5 text-xs ${m.hasProfile ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{m.hasProfile ? "Profile added" : "No profile yet"}</span>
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
                {m.profileSlug && (
                  <div className="sm:col-span-2 lg:col-span-3">
                    <a href={`/contractor/${m.profileSlug}`} target="_blank" rel="noreferrer" className="inline-block rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50">
                      View profile
                    </a>
                    <a href={`/admin/verification?q=${encodeURIComponent(m.company)}`} className="ml-2 inline-block rounded-md border border-emerald-500 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100">
                      Verify profile
                    </a>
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

export default function Acquisition({ site }: { site: string }) {
  const [period, setPeriod] = useState<Period>("today");
  const [r, setR] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  const [target, setTarget] = useState<string>(SHARE_TARGETS[0].value);
  const [phone, setPhone] = useState("");
  const [mailTo, setMailTo] = useState("");
  // The messages the admin has edited by hand. They are kept until the page changes, and then written again for the new page.
  const [edits, setEdits] = useState<{ sig: string; v: Partial<Record<"whatsapp" | "linkedin" | "email" | "subject" | "post" | "comment", string>> }>({ sig: "", v: {} });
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

  const who = {}; // the messages are the same for everyone: a plain "Hi," and an outreach note, with no name or company
  const sig = target;
  const written = {
    whatsapp: shareMessage("whatsapp", target, who).body,
    linkedin: shareMessage("linkedin", target, who).body,
    email: shareMessage("email", target, who).body,
    subject: shareMessage("email", target, who).subject,
    post: sharePost(target),
    comment: SHARE_COMMENT,
  };
  const mine = edits.sig === sig ? edits.v : {};
  const text = { ...written, ...mine };
  const edit = (k: keyof typeof written, v: string) => setEdits({ sig, v: { ...mine, [k]: v } });
  // The categories of outreach, as a drop-down with the chevron: each group holds the kinds of reader and the page the link opens. Used by the link selector and by the LinkedIn card.
  const targetOptions = SHARE_GROUPS.map((g) => (
    <optgroup key={g.group} label={g.group}>
      {g.targets.map((t) => (
        <option key={t.value} value={t.value}>
          {t.label}
        </option>
      ))}
    </optgroup>
  ));
  const share = adminShare(site, target, text, { phone, email: mailTo, subject: text.subject, signOff: shareSignOff(who), post: text.post, comment: text.comment });
  async function copy(what: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      /* the text is on screen to select */
    }
  }
  const maxCh = Math.max(1, ...(r?.channels.map((c) => c.signups + c.profiles + c.tenderConnect) ?? [1]));
  const label = PERIODS.find((p) => p.key === period)?.label.toLowerCase() ?? "";

  return (
    <div className="mt-4 space-y-8">
      <section aria-labelledby="share-h" className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 id="share-h" className="text-base font-semibold text-slate-900">Share the free listing</h2>
        <p className="mt-1 text-sm text-slate-600">
          One outreach message for each channel, the same for everyone (it starts with a plain &quot;Hi,&quot;). Edit it before you send. A WhatsApp number or an e-mail address is optional and only addresses the message. Each channel gets a link of its own, so the dashboard shows which one brought the sign-ups.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs font-medium text-slate-600">
            Where the link opens
            <select className={input} value={target} onChange={(e) => setTarget(e.target.value)}>
              {targetOptions}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">
            WhatsApp number (optional)
            <input className={input} value={phone} inputMode="tel" maxLength={20} placeholder="98765 43210" onChange={(e) => setPhone(e.target.value)} />
          </label>
          <label className="text-xs font-medium text-slate-600">
            E-mail address (optional)
            <input className={input} type="email" value={mailTo} maxLength={120} placeholder="name@company.com" onChange={(e) => setMailTo(e.target.value)} />
          </label>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <div className="flex flex-col rounded-lg border border-slate-200 p-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <MessageCircle className="h-4 w-4 text-emerald-600" aria-hidden /> WhatsApp
            </p>
            <textarea aria-label="WhatsApp message" rows={9} maxLength={1200} className={`${input} flex-1`} value={text.whatsapp} onChange={(e) => edit("whatsapp", e.target.value)} />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <a href={share.whatsapp} target="_blank" rel="noopener noreferrer" className={tile}>
                Open WhatsApp
              </a>
              <button type="button" className={tile} onClick={() => copy("whatsapp", share.whatsappText)}>
                {copied === "whatsapp" ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">{share.whatsapp.includes("wa.me/?") ? "No number given: WhatsApp asks whom to send it to." : "Opens the chat with this number."}</p>
          </div>

          <div className="flex flex-col rounded-lg border border-slate-200 p-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <span aria-hidden className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] bg-sky-700 text-[9px] font-bold leading-none text-white">in</span> LinkedIn message
            </p>
            <label className="mt-1 text-[11px] font-medium text-slate-500">
              Outreach category (also sets the WhatsApp and e-mail text)
              <select aria-label="LinkedIn outreach category" className={input} value={target} onChange={(e) => setTarget(e.target.value)}>
                {targetOptions}
              </select>
            </label>
            <textarea aria-label="LinkedIn message" rows={9} maxLength={1200} className={`${input} flex-1`} value={text.linkedin} onChange={(e) => edit("linkedin", e.target.value)} />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                className={tile}
                onClick={() => {
                  void copy("linkedin", share.linkedinMessage);
                  window.open(share.linkedin, "_blank", "noopener,noreferrer");
                }}
              >
                Copy and open LinkedIn
              </button>
              <button type="button" className={tile} onClick={() => copy("linkedin", share.linkedinMessage)}>
                {copied === "linkedin" ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">LinkedIn cannot open a message with text in it. The message and its link are copied: open the person&apos;s chat and paste.</p>
            <div className="mt-3 border-t border-slate-200 pt-3">
              <p className="text-xs font-semibold text-slate-700">Or share it as a LinkedIn post</p>
              <textarea aria-label="LinkedIn post" rows={4} maxLength={600} className={input} value={text.post} onChange={(e) => edit("post", e.target.value)} />
              <button
                type="button"
                className={`${tile} mt-2 w-full`}
                onClick={() => {
                  void copy("post", share.postText);
                  window.open(share.linkedinPost, "_blank", "noopener,noreferrer");
                }}
              >
                {copied === "post" ? "Copied, paste it in the post" : "Copy and open LinkedIn post"}
              </button>
              <p className="mt-1 text-[11px] text-slate-500">Opens a new LinkedIn post with the link. The quick line is copied: paste it above the link.</p>
            </div>
          </div>

          <div className="flex flex-col rounded-lg border border-slate-200 p-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <Mail className="h-4 w-4 text-slate-600" aria-hidden /> E-mail
            </p>
            <label className="mt-1 text-[11px] font-medium text-slate-500">
              Subject
              <input className={input} value={text.subject} maxLength={150} onChange={(e) => edit("subject", e.target.value)} />
            </label>
            <textarea aria-label="E-mail message" rows={7} maxLength={1500} className={`${input} flex-1`} value={text.email} onChange={(e) => edit("email", e.target.value)} />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <a href={share.email} className={tile}>
                Open e-mail
              </a>
              <button type="button" className={tile} onClick={() => copy("email", share.emailText)}>
                {copied === "email" ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Opens your e-mail program with the subject and message filled in.</p>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-slate-200 p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
            <span aria-hidden className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] bg-sky-700 text-[9px] font-bold leading-none text-white">in</span> One line to comment under someone else&apos;s post
          </p>
          <p className="mt-0.5 text-xs text-slate-500">One line for every kind of reader. Open the other person&apos;s post, paste this as a comment, and the link follows on the same line.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
            <input aria-label="One-line comment" className={input.replace("mt-1 ", "")} value={text.comment} maxLength={300} onChange={(e) => edit("comment", e.target.value)} />
            <button type="button" className={`${tile} sm:px-5`} onClick={() => copy("comment", share.commentText)}>
              {copied === "comment" ? <Check className="h-4 w-4 text-emerald-600" aria-hidden /> : <Copy className="h-4 w-4 text-slate-600" aria-hidden />} {copied === "comment" ? "Copied, paste it as a comment" : "Copy comment with link"}
            </button>
          </div>
          <p className="mt-1 break-all text-xs text-slate-500">{share.commentText}</p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" className={`${tile} sm:w-auto sm:px-5`} onClick={() => copy("link", share.link)}>
            {copied === "link" ? <Check className="h-4 w-4 text-emerald-600" aria-hidden /> : <Copy className="h-4 w-4 text-slate-600" aria-hidden />} {copied === "link" ? "Link copied" : "Copy direct link"}
          </button>
          <p className="break-all text-xs text-slate-500">{share.link}</p>
        </div>
      </section>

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

          <Journeys period={period} />

        </>
      )}
    </div>
  );
}
