"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BiMark } from "@/components/TenderConnectBadge";
import CompanyActions from "@/components/admin/CompanyActions";

// The admin's list of Tender Connect users. Talks only to /api/admin/tc-users (and /api/admin/companies?q= to find a company to link).
interface Company {
  id: number;
  slug: string;
  name: string;
  city: string;
  verified: boolean;
  listed: boolean;
  member: boolean;
  tenderHidden: boolean;
  linkedBy: string;
}
interface User {
  accountId: string;
  name: string | null;
  since: string;
  lastSeen: string | null;
  tenders: number;
  programs: { product: string; licensee: string | null; trial: boolean; computer: string; lastSeen: string; active: boolean; expires: string }[];
  members: { name: string; email: string; phone: string; companyName: string; role: string }[];
  companies: Company[];
  suggestions: { id: number; slug: string; name: string; city: string }[];
}
interface Found {
  id: number;
  name: string;
  city: string;
  type: string;
}
type Show = "all" | "unlinked" | "trial";

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "never");

// The first row of the screen: the numbers over every Tender Connect user, whatever is searched or filtered below.
function tiles(users: User[], now: number) {
  const month = 30 * 24 * 60 * 60 * 1000;
  const within = (iso: string | null) => !!iso && now - new Date(iso).getTime() < month;
  const licensed = users.filter((u) => u.programs.some((p) => !p.trial)).length;
  const trial = users.filter((u) => u.programs.length > 0 && u.programs.every((p) => p.trial)).length;
  const web = users.filter((u) => u.programs.length === 0).length;
  const linked = users.filter((u) => u.companies.length > 0).length;
  return [
    { label: "Tender Connect users", value: users.length, sub: `${users.filter((u) => within(u.since)).length} joined in the last 30 days` },
    { label: "Web only", value: web, sub: "no program on a computer" },
    { label: "Licensed", value: licensed, sub: "a paid licence on a computer" },
    { label: "Free trial", value: trial, sub: "trial licences only" },
    { label: "Linked to a company profile", value: linked, sub: `${users.length - linked} not linked yet` },
    { label: "Active in the last 30 days", value: users.filter((u) => within(u.lastSeen)).length, sub: `of ${users.length} users` },
    { label: "Tenders created", value: users.reduce((n, u) => n + u.tenders, 0), sub: `${users.filter((u) => u.tenders > 0).length} users have created one` },
    { label: "Members behind these accounts", value: users.reduce((n, u) => n + u.members.length, 0), sub: "people who signed in" },
  ];
}

export default function TcUsers() {
  const [all, setAll] = useState<User[] | null>(null);
  const [now] = useState(() => Date.now());
  const [list, setList] = useState<{ users: User[]; total: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [linking, setLinking] = useState<{ accountId: string; q: string; found: Found[] } | null>(null);

  const load = useCallback(
    (q: string, s: Show) =>
      fetch(`/api/admin/tc-users?q=${encodeURIComponent(q)}&show=${s}`, { cache: "no-store" })
        .then((r) => {
          if (!r.ok) throw new Error("not ok");
          return r.json() as Promise<{ users: User[]; total: number }>;
        })
        .then((j) => {
          setList(j);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [],
  );
  const loadAll = useCallback(
    () =>
      fetch("/api/admin/tc-users?q=&show=all", { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<{ users: User[] }>) : Promise.reject()))
        .then((j) => setAll(j.users))
        .catch(() => undefined),
    [],
  );
  useEffect(() => {
    void loadAll();
  }, [loadAll]);
  useEffect(() => {
    const t = setTimeout(() => void load(search, show), 300);
    return () => clearTimeout(t);
  }, [search, show, load]);

  // companies matching what the admin types in the "link to a company" box
  useEffect(() => {
    if (!linking || linking.q.trim().length < 2) return;
    const q = linking.q;
    const t = setTimeout(() => {
      fetch(`/api/admin/companies?q=${encodeURIComponent(q)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : { companies: [] }))
        .then((j: { companies: Found[] }) => setLinking((l) => (l && l.q === q ? { ...l, found: j.companies.slice(0, 8) } : l)))
        .catch(() => undefined);
    }, 300);
    return () => clearTimeout(t);
  }, [linking]);

  async function act(action: "link" | "unlink", accountId: string, companyId: number) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/tc-users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, accountId, companyId }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) throw new Error(j.error ?? "The change could not be saved.");
      setMsg({ ok: true, text: action === "link" ? "Linked. The company now shows the Tender Connect user badge." : "Link removed." });
      setLinking(null);
      await Promise.all([load(search, show), loadAll()]);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "The change could not be saved." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4">
      {all && (
        <section aria-label="Tender Connect users at a glance" className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tiles(all, now).map((t) => (
            <div key={t.label} className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">{t.label}</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{t.value}</p>
              <p className="mt-0.5 text-xs text-slate-500">{t.sub}</p>
            </div>
          ))}
        </section>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[14rem] flex-1 text-sm font-medium text-slate-700">
          Search
          <input className={input} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Company, licensee, member name or e-mail" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Show
          <select className={input} value={show} onChange={(e) => setShow(e.target.value as Show)}>
            <option value="all">All Tender Connect users</option>
            <option value="unlinked">Not linked to a company profile</option>
            <option value="trial">Free trial only</option>
          </select>
        </label>
      </div>
      {msg && (
        <p role="status" className={`mt-3 text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
          {msg.text}
        </p>
      )}
      {failed && <p className="mt-4 text-sm text-red-700">The list could not be loaded. Check that you are signed in and try again.</p>}
      {list && <p className="mt-4 text-sm text-slate-500">{list.total} Tender Connect {list.total === 1 ? "user" : "users"}</p>}
      <ul className="mt-2 space-y-3">
        {list?.users.map((u) => {
          const label = u.companies[0]?.name ?? u.name ?? u.programs.find((p) => p.licensee)?.licensee ?? u.members[0]?.companyName ?? "Unnamed account";
          const trial = u.programs.length > 0 && u.programs.every((p) => p.trial);
          return (
            <li key={u.accountId} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-2">
                <BiMark className="h-5 w-5 text-[10px]" />
                <h2 className="text-base font-semibold text-slate-900">{label}</h2>
                {u.programs.length === 0 ? (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Web only</span>
                ) : (
                  <span className={`rounded-full px-2 py-0.5 text-xs ${trial ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>{trial ? "Free trial" : "Licensed"}</span>
                )}
                <span className="text-xs text-slate-500">
                  since {day(u.since)} · last used {day(u.lastSeen)} · {u.tenders} {u.tenders === 1 ? "tender" : "tenders"}
                </span>
              </div>

              <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Directory company profile</p>
                  {u.companies.length ? (
                    <ul className="mt-1 space-y-1">
                      {u.companies.map((c) => (
                        <li key={c.id} className="flex flex-wrap items-center gap-2">
                          <Link href={`/contractor/${c.slug}`} target="_blank" className="font-medium text-slate-900 underline-offset-2 hover:underline">
                            {c.name}
                          </Link>
                          <span className="text-slate-500">{c.city}</span>
                          {c.verified && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">Verified</span>}
                          <button type="button" className={btn} disabled={busy} onClick={() => act("unlink", u.accountId, c.id)}>
                            Unlink
                          </button>
                          <div className="w-full">
                            <CompanyActions
                              c={{ id: c.id, slug: c.slug, name: c.name, listed: c.listed, member: c.member, verified: c.verified, tender_hidden: c.tenderHidden }}
                              onChanged={() => void load(search, show)}
                              onMessage={(m) => setMsg(m)}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-slate-500">Not linked, so no badge is shown yet.</p>
                  )}
                  {u.companies.length === 0 && u.suggestions.length > 0 && (
                    <div className="mt-2">
                      <p className="text-xs text-slate-500">Same name in the directory:</p>
                      {u.suggestions.map((s) => (
                        <p key={s.id} className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="font-medium text-slate-900">{s.name}</span>
                          <span className="text-slate-500">{s.city}</span>
                          <button type="button" className={btn} disabled={busy} onClick={() => act("link", u.accountId, s.id)}>
                            Link
                          </button>
                        </p>
                      ))}
                    </div>
                  )}
                  {linking?.accountId === u.accountId ? (
                    <div className="mt-2">
                      <input className={input} autoFocus value={linking.q} onChange={(e) => setLinking({ accountId: u.accountId, q: e.target.value, found: [] })} placeholder="Type the company name" />
                      {linking.found.map((f) => (
                        <p key={f.id} className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="font-medium text-slate-900">{f.name}</span>
                          <span className="text-slate-500">{f.city}</span>
                          <button type="button" className={btn} disabled={busy} onClick={() => act("link", u.accountId, f.id)}>
                            Link
                          </button>
                        </p>
                      ))}
                      <button type="button" className={`${btn} mt-2`} onClick={() => setLinking(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button type="button" className={`${btn} mt-2`} onClick={() => setLinking({ accountId: u.accountId, q: "", found: [] })}>
                      Link to a company
                    </button>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Programs and members</p>
                  {u.programs.length === 0 && u.members.length === 0 && <p className="mt-1 text-slate-500">None yet.</p>}
                  <ul className="mt-1 space-y-1 text-slate-700">
                    {u.programs.map((p, i) => (
                      <li key={i}>
                        {p.product} · {p.trial ? "free trial" : "licensed"}
                        {p.licensee ? ` · ${p.licensee}` : ""} · computer {p.computer} · {p.active ? `valid to ${day(p.expires)}` : "not active"}
                      </li>
                    ))}
                    {u.members.map((m, i) => (
                      <li key={`m${i}`}>
                        Website member{m.role === "owner" ? " (owner)" : ""}: {m.name || "—"}
                        {m.email ? ` · ${m.email}` : ""}
                        {m.phone ? ` · ${m.phone}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {list && list.users.length === 0 && <p className="mt-4 text-sm text-slate-500">No Tender Connect users match.</p>}
    </div>
  );
}
