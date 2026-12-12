"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import CompanyProfileEditor from "@/components/CompanyProfileEditor";
import { DIRECTORY_TYPES, typeLabel } from "@/lib/directory-core";

// The owner's company list on www.bidcore.in: add, edit, hide, delete, and keep off tenders. Talks only to /api/admin/companies.
interface Company {
  id: number;
  slug: string;
  name: string;
  type: string;
  city: string;
  state: string | null;
  pincode: string | null;
  country: string;
  trades: string[];
  website: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  contact_name: string | null;
  designation: string | null;
  listed: boolean;
  member: boolean;
  tender_hidden: boolean;
}

const EMPTY = { name: "", type: "", city: "", state: "", pincode: "", country: "India", trades: "", website: "", contact_name: "", designation: "", email: "", phone: "", address: "" };
type Form = typeof EMPTY;

const FIELDS: [keyof Form, string, number, string?][] = [
  ["city", "City *", 120],
  ["state", "State", 100],
  ["pincode", "PIN code", 6, "400001"],
  ["country", "Country", 80],
  ["website", "Website", 300, "www.company.in"],
  ["contact_name", "Contact person", 120],
  ["designation", "Designation", 100, "Managing Partner, Estimator"],
  ["email", "Contact email", 200],
  ["phone", "Contact phone", 40, "+91"],
];

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";

const fetchList = (q: string) =>
  fetch(`/api/admin/companies?q=${encodeURIComponent(q)}`, { cache: "no-store" }).then((r) => {
    if (!r.ok) throw new Error("not ok");
    return r.json() as Promise<{ companies: Company[]; total: number }>;
  });

export default function CompanyAdmin() {
  const [list, setList] = useState<{ companies: Company[]; total: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<Form>(EMPTY);
  const [editing, setEditing] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; field?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [profileOf, setProfileOf] = useState<{ id: number; name: string } | null>(null); // whose logo, keywords and products are open

  const load = useCallback(
    (q: string) =>
      fetchList(q)
        .then((j) => {
          setList(j);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [],
  );
  // Searches a moment after the typing stops.
  useEffect(() => {
    const t = setTimeout(() => void load(search), 300);
    return () => clearTimeout(t);
  }, [search, load]);

  async function send(body: Record<string, unknown>, done: string): Promise<boolean> {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/companies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg({ ok: false, text: j.error ?? "That did not work.", field: j.field });
        return false;
      }
      setMsg({ ok: true, text: done });
      if (body.action === "create" && j.company) setProfileOf({ id: j.company.id, name: j.company.name }); // go on to its logo and products
      await load(search);
      return true;
    } catch {
      setMsg({ ok: false, text: "That did not work. Check your connection and try again." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const ok = await send({ action: editing ? "update" : "create", id: editing, ...form }, editing ? "Company updated." : "Company added to the directory.");
    if (ok) {
      setForm(EMPTY);
      setEditing(null);
    }
  }

  function edit(c: Company) {
    setEditing(c.id);
    setMsg(null);
    setForm({
      name: c.name,
      type: c.type,
      city: c.city,
      state: c.state ?? "",
      pincode: c.pincode ?? "",
      country: c.country,
      trades: c.trades.join(", "),
      website: c.website ?? "",
      contact_name: c.contact_name ?? "",
      designation: c.designation ?? "",
      email: c.email ?? "",
      phone: c.phone ?? "",
      address: c.address ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const bad = (f: string) => (msg && !msg.ok && msg.field === f ? " border-red-400" : "");

  return (
    <div className="mt-6 space-y-8">
      <form id="add" onSubmit={submit} className="scroll-mt-4 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">{editing ? "Edit company" : "Add a company"}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Company name *
            <input className={input + bad("name")} value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={300} required />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Company type *
            <select className={input + bad("type")} value={form.type} onChange={(e) => set("type", e.target.value)} required>
              <option value="">Choose</option>
              {DIRECTORY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {typeLabel(t)}
                </option>
              ))}
            </select>
          </label>
          {FIELDS.map(([key, label, max, placeholder]) => (
            <label key={key} className="block text-sm font-medium text-slate-700">
              {label}
              <input className={input + bad(key)} value={form[key]} onChange={(e) => set(key, e.target.value)} maxLength={max} placeholder={placeholder} required={key === "city"} />
            </label>
          ))}
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Trades <span className="font-normal text-slate-400">(separated by commas)</span>
            <input className={input} value={form.trades} onChange={(e) => set("trades", e.target.value)} placeholder="Civil, MEP, Roads & Highways" />
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Address
            <textarea className={input} rows={2} value={form.address} onChange={(e) => set("address", e.target.value)} maxLength={400} />
          </label>
        </div>
        <p className="mt-2 text-xs text-slate-500">In the directory, signed-in members see the contact in full and visitors a masked part. On tenders published under this company&apos;s name, everyone sees it. Add contact details only when the company publishes them or agreed.</p>
        {msg && (
          <p role="status" className={`mt-3 rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"}`}>
            {msg.text}
          </p>
        )}
        <div className="mt-4 flex gap-2">
          <button type="submit" disabled={busy} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {editing ? "Save changes" : "Add company"}
          </button>
          {editing && (
            <button type="button" className={btn} onClick={() => { setEditing(null); setForm(EMPTY); setMsg(null); }}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {profileOf && (
        <section className="rounded-lg border border-slate-300 bg-white p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Logo, keywords and products: {profileOf.name}</h2>
            <button type="button" className={btn} onClick={() => setProfileOf(null)}>
              Close
            </button>
          </div>
          <CompanyProfileEditor key={profileOf.id} endpoint="/api/admin/companies/profile" companyId={profileOf.id} />
        </section>
      )}

      <section>
        <h2 className="text-base font-semibold text-slate-900">Companies</h2>
        <input type="search" className={input + " max-w-md"} placeholder="Search by name, city or type" aria-label="Search the company list" value={search} onChange={(e) => setSearch(e.target.value)} />
        {failed && <p className="mt-2 text-sm text-red-700">The list could not be loaded. Try again shortly.</p>}
        {!list && !failed && <p className="mt-2 text-sm text-slate-500">Loading…</p>}
        {list && (
          <p className="mt-2 text-xs text-slate-500">
            {list.total > list.companies.length ? `Showing the newest ${list.companies.length} of ${list.total}. Search to find others.` : `${list.total} compan${list.total === 1 ? "y" : "ies"}`}
          </p>
        )}
        {list && list.companies.length > 0 && (
          <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Company</th>
                  <th className="px-3 py-2">Contact</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {list.companies.map((c) => (
                  <tr key={c.id} className="border-t border-slate-100 align-top">
                    <td className="px-3 py-2">
                      {c.listed ? (
                        <a className="font-medium text-slate-900 underline-offset-2 hover:underline" href={`/contractor/${c.slug}`} target="_blank" rel="noreferrer">{c.name}</a>
                      ) : (
                        <span className="font-medium text-slate-500">{c.name}</span>
                      )}
                      <div className="text-xs text-slate-500">{[c.type, c.city].join(" · ")}</div>
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-600">
                      {[[c.contact_name, c.designation].filter(Boolean).join(", "), c.email, c.phone].filter(Boolean).map((line) => (
                        <div key={line} className="break-all">{line}</div>
                      ))}
                    </td>
                    <td className="px-3 py-2 text-xs">
                      <div>{c.listed ? "Public" : "Hidden"}</div>
                      <div className="text-slate-500">{c.member ? "Added by a member" : "Added by Bidcore"}</div>
                      {c.tender_hidden && <div className="font-medium text-amber-700">Kept off tenders</div>}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1.5">
                        {!c.member && <button className={btn} disabled={busy} onClick={() => edit(c)}>Edit</button>}
                        {!c.member && <button className={btn} disabled={busy} onClick={() => setProfileOf({ id: c.id, name: c.name })}>Logo &amp; products</button>}
                        {!c.member && (
                          <button className={btn} disabled={busy} onClick={() => send({ action: c.listed ? "hide" : "show", id: c.id }, c.listed ? "Hidden from the directory." : "Shown in the directory.")}>
                            {c.listed ? "Hide" : "Show"}
                          </button>
                        )}
                        {!c.member &&
                          (confirmDelete === c.id ? (
                            <>
                              <button
                                className={btn + " border-red-400 text-red-700"}
                                disabled={busy}
                                title="Deletes this company, its logo, products and enquiries completely. The change log keeps what the company record said."
                                onClick={() => {
                                  setConfirmDelete(null);
                                  void send({ action: "delete", id: c.id }, "Company deleted completely.");
                                }}
                              >
                                Confirm delete
                              </button>
                              <button className={btn} onClick={() => setConfirmDelete(null)}>Cancel</button>
                            </>
                          ) : (
                            <button className={btn} disabled={busy} onClick={() => setConfirmDelete(c.id)}>Delete</button>
                          ))}
                        <button className={btn} disabled={busy} onClick={() => send({ action: c.tender_hidden ? "tender_on" : "tender_off", id: c.id }, c.tender_hidden ? "Its contact shows on its tenders again." : "Its contact no longer shows on tenders.")}>
                          {c.tender_hidden ? "Allow on tenders" : "Remove from tenders"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list && list.companies.length === 0 && <p className="mt-2 text-sm text-slate-500">No company matches.</p>}
      </section>
    </div>
  );
}
