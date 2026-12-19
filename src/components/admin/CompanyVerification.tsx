"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, ExternalLink } from "lucide-react";
import AskToComplete from "@/components/admin/AskToComplete";
import CompanyActions from "@/components/admin/CompanyActions";
import CompanyFilterBar from "@/components/admin/CompanyFilterBar";
import StandardMail from "@/components/admin/StandardMail";
import { NO_FILTER, companyFilterQuery, type CompanyFilter } from "@/lib/admin-companies-core";

// The admin's verification screen: companies waiting for a check (or already verified), with what is needed to check them, and the buttons that give or take away the Verified
// badge. Talks only to /api/admin/companies (actions verify / unverify).
interface Company {
  id: number;
  slug: string;
  name: string;
  type: string;
  city: string;
  state: string | null;
  pincode: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  contact_name: string | null;
  designation: string | null;
  listed: boolean;
  member: boolean;
  verified: boolean;
  verified_note: string | null;
  completion?: number;
  askedAt?: string | null;
  askedTimes?: number;
  missing?: string[];
  tips?: { key: string; label: string; tip: string; gain: number }[];
  tender_hidden: boolean;
  logo?: boolean;
  products?: number;
}

type Show = "0" | "1" | "";

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";

const fetchList = (f: CompanyFilter, show: Show) =>
  fetch(`/api/admin/companies?${companyFilterQuery(f, { verified: show })}`, { cache: "no-store" }).then((r) => {
    if (!r.ok) throw new Error("not ok");
    return r.json() as Promise<{ companies: Company[]; total: number }>;
  });

export default function CompanyVerification({ initialQuery = "" }: { initialQuery?: string }) {
  const [list, setList] = useState<{ companies: Company[]; total: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<CompanyFilter>({ ...NO_FILTER, q: initialQuery, sort: "name" });
  const [show, setShow] = useState<Show>(initialQuery ? "" : "0");   // arriving from a member's "Verify profile" shortcut: show that company whatever its state
  const [removing, setRemoving] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<{ id: number; note: string } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(
    (f: CompanyFilter, s: Show) =>
      fetchList(f, s)
        .then((j) => {
          setList(j);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [],
  );
  useEffect(() => {
    const t = setTimeout(() => void load(filter, show), 300);
    return () => clearTimeout(t);
  }, [filter, show, load]);

  async function send(body: Record<string, unknown>, done: string): Promise<boolean> {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/companies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg({ ok: false, text: j.error ?? "That did not work." });
        return false;
      }
      setMsg({ ok: true, text: done });
      await load(filter, show);
      return true;
    } catch {
      setMsg({ ok: false, text: "That did not work. Check your connection and try again." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const tab = (value: Show, label: string) => (
    <button type="button" onClick={() => setShow(value)} aria-pressed={show === value} className={`rounded-full px-4 py-1.5 text-sm font-medium ${show === value ? "bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>
      {label}
    </button>
  );
  const web = (u: string) => (u.startsWith("http") ? u : `https://${u}`);

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {tab("0", "Waiting for verification")}
        {tab("1", "Verified")}
        {tab("", "All")}
      </div>
      <CompanyFilterBar value={filter} onChange={setFilter} />
      <StandardMail kind="verification" />
      {msg && (
        <p role="status" className={`rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"}`}>
          {msg.text}
        </p>
      )}
      {failed && <p className="text-sm text-red-700">The list could not be loaded. Try again shortly.</p>}
      {!list && !failed && <p className="text-sm text-slate-500">Loading…</p>}
      {list && (
        <p className="text-xs text-slate-500">
          {list.total > list.companies.length ? `Showing the first ${list.companies.length} of ${list.total}. Use the filters to narrow the list.` : `${list.total} compan${list.total === 1 ? "y" : "ies"}`}
        </p>
      )}
      {list && list.companies.length === 0 && <p className="rounded-md border border-slate-200 bg-white px-3 py-4 text-sm text-slate-600">{show === "0" ? "Every matching company is verified." : "No company matches."}</p>}
      <ul className="space-y-3">
        {list?.companies.map((c) => (
          <li key={c.id} className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                  {c.listed ? (
                    <a className="underline-offset-2 hover:underline" href={`/contractor/${c.slug}`} target="_blank" rel="noreferrer">
                      {c.name}
                    </a>
                  ) : (
                    <span className="text-slate-500">{c.name} (hidden)</span>
                  )}
                  {c.verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                      <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Verified
                    </span>
                  )}
                </p>
                <p className="text-xs text-slate-500">
                  {[c.type, [c.city, c.state].filter(Boolean).join(", "), c.member ? "Added by a member" : "Added by Bidcore"].filter(Boolean).join(" · ")}
                </p>
                <dl className="mt-2 grid gap-x-6 gap-y-1 text-xs text-slate-600 sm:grid-cols-2">
                  <div>Contact: {[c.contact_name, c.designation].filter(Boolean).join(", ") || "-"}</div>
                  <div>Phone: {c.phone ?? "-"}</div>
                  <div className="break-all">Email: {c.email ?? "-"}</div>
                  <div className="flex items-center gap-1 break-all">
                    Website:{" "}
                    {c.website ? (
                      <a className="inline-flex items-center gap-1 text-slate-800 underline-offset-2 hover:underline" href={web(c.website)} target="_blank" rel="noopener noreferrer nofollow">
                        {c.website.replace(/^https?:\/\//, "")} <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                    ) : (
                      "-"
                    )}
                  </div>
                  <div className="sm:col-span-2">Address: {[c.address, c.pincode && `PIN ${c.pincode}`].filter(Boolean).join(", ") || "-"}</div>
                </dl>
                {c.verified && c.verified_note && <p className="mt-2 text-xs text-emerald-800">Checked: {c.verified_note}</p>}
                <AskToComplete id={c.id} percent={c.completion} tips={c.tips} hasEmail={Boolean(c.email) || c.member} askedAt={c.askedAt} verification={!c.verified} onSent={() => void load(filter, show)} />
                <div className="mt-3">
                  <CompanyActions c={c} showVerify={false} onChanged={() => void load(filter, show)} onMessage={(m) => setMsg(m)} />
                </div>
              </div>
              <div className="w-full sm:w-72">
                {c.verified ? (
                  <button className={btn} disabled={busy} onClick={() => send({ action: "unverify", id: c.id }, "The Verified badge was removed.")}>
                    Remove verified badge
                  </button>
                ) : open?.id === c.id ? (
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-slate-700">
                      How did you check this company? *
                      <input className={input} autoFocus value={open.note} onChange={(e) => setOpen({ id: c.id, note: e.target.value })} placeholder="GSTIN, website and phone checked" maxLength={300} />
                    </label>
                    <div className="flex gap-2">
                      <button
                        className={btn + " border-emerald-500 text-emerald-800"}
                        disabled={busy || open.note.trim().length < 3}
                        onClick={async () => {
                          if (await send({ action: "verify", id: c.id, note: open.note }, `${c.name} now shows the Verified badge.`)) setOpen(null);
                        }}
                      >
                        Give verified badge
                      </button>
                      <button className={btn} onClick={() => setOpen(null)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button className={btn} disabled={busy} onClick={() => setOpen({ id: c.id, note: "" })}>
                    Verify this company
                  </button>
                )}
                <div className="mt-2">
                  {removing === c.id ? (
                    <div className="space-y-1.5 rounded-md border border-red-200 bg-red-50 p-2">
                      <p className="text-xs text-red-900">
                        Remove <b>{c.name}</b> from the database completely? Its profile, logo, products and enquiries are deleted, it disappears from the directory and from the desktop programs at their next sync.
                        {c.member ? " The member's sign-in account stays." : ""} This cannot be undone.
                      </p>
                      <div className="flex gap-2">
                        <button
                          className={btn + " border-red-400 text-red-700"}
                          disabled={busy}
                          onClick={async () => {
                            if (await send({ action: "remove", id: c.id, confirm: true }, `${c.name} was removed from the database.`)) setRemoving(null);
                          }}
                        >
                          Yes, remove it
                        </button>
                        <button className={btn} onClick={() => setRemoving(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button className={btn + " border-red-300 text-red-700"} disabled={busy} onClick={() => setRemoving(c.id)}>
                      Remove from database
                    </button>
                  )}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
