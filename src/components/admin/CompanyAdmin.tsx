"use client";

import { ImagePlus } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import CompanyProfileEditor from "@/components/CompanyProfileEditor";
import TradePicker from "@/components/TradePicker";
import { DIRECTORY_TYPES, typeLabel } from "@/lib/directory-core";
import { STATES } from "@/lib/data";
import { COUNTRIES } from "@/lib/roles";
import { shrinkImage } from "@/lib/shrink-image";
import { imageUrl } from "@/lib/company-profile-core";
import AskToComplete from "@/components/admin/AskToComplete";
import CompanyFilterBar from "@/components/admin/CompanyFilterBar";
import { NO_FILTER, companyFilterQuery, type CompanyFilter } from "@/lib/admin-companies-core";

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
  verified: boolean;
  verified_note: string | null;
  completion?: number;
  missing?: string[];
}

const EMPTY = { name: "", type: "", city: "", state: "", pincode: "", country: "India", trades: "", website: "", contact_name: "", designation: "", email: "", phone: "", address: "", about: "" };
type Form = typeof EMPTY;

const FIELDS: [keyof Form, string, number, string?][] = [
  ["city", "City *", 120],
  ["pincode", "PIN code", 6, "400001"],
  ["website", "Website", 300, "www.company.in"],
  ["contact_name", "Contact person", 120],
  ["designation", "Designation", 100, "Managing Partner, Estimator"],
  ["email", "Contact email *", 200],
  ["phone", "Contact phone *", 40, "+91"],
];

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";

const fetchList = (f: CompanyFilter) =>
  fetch(`/api/admin/companies?${companyFilterQuery(f)}`, { cache: "no-store" }).then((r) => {
    if (!r.ok) throw new Error("not ok");
    return r.json() as Promise<{ companies: Company[]; total: number }>;
  });

export default function CompanyAdmin() {
  const [list, setList] = useState<{ companies: Company[]; total: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<CompanyFilter>(NO_FILTER);
  const [form, setForm] = useState<Form>(EMPTY);
  const [editing, setEditing] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; field?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [verifying, setVerifying] = useState<{ id: number; note: string } | null>(null); // the company being verified and how it was checked
  const [profileOf, setProfileOf] = useState<{ id: number; name: string } | null>(null); // whose logo, keywords and products are open
  // The cover picture and logo chosen in the form (shrunk, sent once the company is saved), the ones the edited company already has, and its other business details (kept as they are when About changes).
  const [cover, setCover] = useState("");
  const [logo, setLogo] = useState("");
  const [saved, setSaved] = useState<{ cover: string | null; logo: string | null; business: Record<string, unknown> | null }>({ cover: null, logo: null, business: null });
  const [pictureError, setPictureError] = useState("");

  const load = useCallback(
    (f: CompanyFilter) =>
      fetchList(f)
        .then((j) => {
          setList(j);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [],
  );
  // Searches a moment after the typing stops.
  useEffect(() => {
    const t = setTimeout(() => void load(filter), 300);
    return () => clearTimeout(t);
  }, [filter, load]);

  async function send(body: Record<string, unknown>, done: string): Promise<{ id: number; name: string } | null> {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/companies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg({ ok: false, text: j.error ?? "That did not work.", field: j.field });
        return null;
      }
      setMsg({ ok: true, text: done });
      if (body.action === "create" && j.company) setProfileOf({ id: j.company.id, name: j.company.name }); // go on to its keywords, business details and products
      await load(filter);
      return j.company ?? { id: Number(body.id), name: "" };
    } catch {
      setMsg({ ok: false, text: "That did not work. Check your connection and try again." });
      return null;
    } finally {
      setBusy(false);
    }
  }

  /** One change to the company's profile (logo, cover, About), through the profile route. */
  const profile = async (id: number, body: Record<string, unknown>): Promise<boolean> => {
    try {
      return (await fetch("/api/admin/companies/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...body }) })).ok;
    } catch {
      return false;
    }
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const company = await send({ action: editing ? "update" : "create", id: editing, ...form }, editing ? "Company updated." : "Company added to the directory.");
    if (!company) return;
    // The picture and About go on the saved company. A failure here does not undo the company.
    const failed: string[] = [];
    if (logo && !(await profile(company.id, { action: "logo", image: logo }))) failed.push("logo");
    if (cover && !(await profile(company.id, { action: "cover", image: cover }))) failed.push("cover picture");
    const b = saved.business ?? {};
    if (form.about.trim() !== String(b.summary ?? "")) {
      const lakh = (n: unknown) => (typeof n === "number" ? n / 100000 : "");
      const business = { ...b, summary: form.about, project_min_lakh: lakh(b.project_min), project_max_lakh: lakh(b.project_max) };
      if (!(await profile(company.id, { action: "business", ...business }))) failed.push("About text");
    }
    if (failed.length) setMsg({ ok: false, text: `The company was saved, but the ${failed.join(" and ")} could not be saved. Open Logo & products to add ${failed.length > 1 ? "them" : "it"} again.` });
    setForm(EMPTY);
    setEditing(null);
    setCover("");
    setLogo("");
    setSaved({ cover: null, logo: null, business: null });
  }

  async function pick(file: File | undefined, sizes: number[] | undefined, apply: (image: string) => void) {
    if (!file) return;
    setPictureError("");
    try {
      apply(await shrinkImage(file, sizes));
    } catch {
      setPictureError("This picture could not be used. Choose a JPG, PNG or WebP picture.");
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
      about: "",
    });
    setCover("");
    setLogo("");
    setSaved({ cover: null, logo: null, business: null });
    // Its logo, cover picture and About text, to show and to keep when only something else is changed.
    fetch(`/api/admin/companies/profile?id=${c.id}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p: { cover_id: string | null; logo_id: string | null; business: Record<string, unknown> } | null) => {
        if (!p) return;
        setSaved({ cover: imageUrl(p.cover_id), logo: imageUrl(p.logo_id), business: p.business });
        setForm((f) => (f.name === c.name ? { ...f, about: String(p.business?.summary ?? "") } : f));
      })
      .catch(() => {});
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const bad = (f: string) => (msg && !msg.ok && msg.field === f ? " border-red-400" : "");

  return (
    <div className="mt-6 space-y-8">
      <form id="add" onSubmit={submit} className="scroll-mt-4 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">{editing ? "Edit company" : "Add a company"}</h2>
        <div className="mt-3">
          <div className="relative h-32 overflow-hidden rounded-lg border border-slate-200 bg-gradient-to-br from-slate-700 to-slate-400 sm:h-40">
            {/* eslint-disable-next-line @next/next/no-img-element -- the chosen picture, or one served from this site's database */}
            {(cover || saved.cover) && <img src={cover || saved.cover!} alt="Cover picture" className="h-full w-full object-cover" />}
            <div className="absolute bottom-3 right-3 flex items-center gap-2">
              {cover && (
                <button type="button" onClick={() => setCover("")} className="rounded-md bg-white/90 px-3 py-1.5 text-sm font-medium text-slate-700 shadow hover:bg-white">
                  Remove
                </button>
              )}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 shadow hover:bg-slate-100">
                <ImagePlus className="h-4 w-4" aria-hidden />
                {cover || saved.cover ? "Change cover picture" : "Add cover picture"}
                <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload a cover picture" className="sr-only" onChange={(e) => { void pick(e.target.files?.[0], [1600, 1280, 1000, 760], setCover); e.target.value = ""; }} />
              </label>
            </div>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">Cover picture <span className="text-slate-400">(optional)</span>: a wide picture of the company&apos;s work or office, shown across the top of its page.</p>
          <div className="mt-3 flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white text-xs text-slate-400">
              {/* eslint-disable-next-line @next/next/no-img-element -- the chosen picture, or one served from this site's database */}
              {logo || saved.logo ? <img src={logo || saved.logo!} alt="Company logo" className="h-full w-full object-contain" /> : "No logo"}
            </div>
            <div className="text-sm">
              <label className="inline-block cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800 hover:border-slate-700">
                {logo || saved.logo ? "Change logo" : "Upload logo"}
                <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload a company logo" className="sr-only" onChange={(e) => { void pick(e.target.files?.[0], undefined, setLogo); e.target.value = ""; }} />
              </label>
              {logo && (
                <button type="button" onClick={() => setLogo("")} className="ml-3 font-medium text-slate-600 hover:underline">
                  Remove
                </button>
              )}
              <p className="mt-1 text-xs text-slate-500">Company logo <span className="text-slate-400">(optional)</span>. JPG, PNG or WebP.</p>
            </div>
          </div>
          {pictureError && <p className="mt-1 text-xs text-red-700">{pictureError}</p>}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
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
          <label className="block text-sm font-medium text-slate-700">
            Country
            <select className={input + bad("country")} value={form.country} onChange={(e) => set("country", e.target.value)}>
              {!COUNTRIES.some((c) => c.label === form.country) && <option>{form.country}</option>}
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.label}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          {form.country === "India" ? (
            <label className="block text-sm font-medium text-slate-700">
              State
              <select className={input + bad("state")} value={form.state} onChange={(e) => set("state", e.target.value)}>
                <option value="">Choose</option>
                {form.state && !STATES.some((s) => s.name === form.state) && <option>{form.state}</option>}
                {STATES.map((s) => (
                  <option key={s.slug}>{s.name}</option>
                ))}
              </select>
            </label>
          ) : (
            <label className="block text-sm font-medium text-slate-700">
              State / region
              <input className={input + bad("state")} value={form.state} onChange={(e) => set("state", e.target.value)} maxLength={100} />
            </label>
          )}
          {FIELDS.map(([key, label, max, placeholder]) => (
            <label key={key} className="block text-sm font-medium text-slate-700">
              {label}
              <input className={input + bad(key)} value={form[key]} onChange={(e) => set(key, e.target.value)} maxLength={max} placeholder={placeholder} required={key === "city" || key === "email" || key === "phone"} />
            </label>
          ))}
          <div className="sm:col-span-2">
            <TradePicker value={form.trades} onChange={(v) => set("trades", v)} companyType={typeLabel(form.type)} />
          </div>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Address *
            <textarea className={input + bad("address")} required rows={2} value={form.address} onChange={(e) => set("address", e.target.value)} maxLength={400} />
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            About the company <span className="font-normal text-slate-400">(shown on the company page)</span>
            <textarea className={input} rows={3} value={form.about} onChange={(e) => set("about", e.target.value)} maxLength={2000} />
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
            <button type="button" className={btn} onClick={() => { setEditing(null); setForm(EMPTY); setMsg(null); setCover(""); setLogo(""); setSaved({ cover: null, logo: null, business: null }); }}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {profileOf && (
        <section className="rounded-lg border border-slate-300 bg-white p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">More for {profileOf.name}: keywords, business details, products and projects</h2>
            <button type="button" className={btn} onClick={() => setProfileOf(null)}>
              Close
            </button>
          </div>
          <CompanyProfileEditor key={profileOf.id} endpoint="/api/admin/companies/profile" companyId={profileOf.id} />
        </section>
      )}

      <section>
        <h2 className="text-base font-semibold text-slate-900">Companies</h2>
        <div className="mt-2">
          <CompanyFilterBar value={filter} onChange={setFilter} />
        </div>
        {failed && <p className="mt-2 text-sm text-red-700">The list could not be loaded. Try again shortly.</p>}
        {!list && !failed && <p className="mt-2 text-sm text-slate-500">Loading…</p>}
        {list && (
          <p className="mt-2 text-xs text-slate-500">
            {list.total > list.companies.length ? `Showing the first ${list.companies.length} of ${list.total}. Use the filters to narrow the list.` : `${list.total} compan${list.total === 1 ? "y" : "ies"}`}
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
                      <div className="text-xs text-slate-500">{[typeLabel(c.type), c.city].join(" · ")}</div>
                      <AskToComplete id={c.id} percent={c.completion} missing={c.missing} hasEmail={Boolean(c.email) || c.member} onSent={() => void load(filter)} />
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
                      {c.verified && (
                        <div className="font-medium text-emerald-700" title={c.verified_note ?? undefined}>
                          Verified{c.verified_note ? `: ${c.verified_note}` : ""}
                        </div>
                      )}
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
                        {c.verified ? (
                          <button className={btn} disabled={busy} onClick={() => send({ action: "unverify", id: c.id }, "The Verified badge was removed.")}>
                            Remove verified badge
                          </button>
                        ) : verifying?.id === c.id ? (
                          <div className="flex w-64 flex-col gap-1.5">
                            <label className="text-xs font-medium text-slate-700">
                              How did you check this company?
                              <input
                                className={input}
                                autoFocus
                                value={verifying.note}
                                onChange={(e) => setVerifying({ id: c.id, note: e.target.value })}
                                placeholder="GSTIN, website and phone checked"
                                maxLength={300}
                              />
                            </label>
                            <div className="flex gap-1.5">
                              <button
                                className={btn + " border-emerald-500 text-emerald-800"}
                                disabled={busy || verifying.note.trim().length < 3}
                                onClick={async () => {
                                  if (await send({ action: "verify", id: c.id, note: verifying.note }, "The company now shows the Verified badge.")) setVerifying(null);
                                }}
                              >
                                Give verified badge
                              </button>
                              <button className={btn} onClick={() => setVerifying(null)}>Cancel</button>
                            </div>
                          </div>
                        ) : (
                          <button className={btn} disabled={busy} onClick={() => setVerifying({ id: c.id, note: "" })}>Verify</button>
                        )}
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
