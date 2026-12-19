"use client";

import { ImagePlus, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import CoverSlideshow from "@/components/CoverSlideshow";
import CompanyProfileEditor, { type ProfilePart } from "@/components/CompanyProfileEditor";
import TradePicker from "@/components/TradePicker";
import { DIRECTORY_TYPES, typeLabel } from "@/lib/directory-core";
import { STATES } from "@/lib/data";
import { COUNTRIES } from "@/lib/roles";
import { shrinkImage } from "@/lib/shrink-image";
import { MAX_COVERS, imageUrl } from "@/lib/company-profile-core";
import AskToComplete from "@/components/admin/AskToComplete";
import CompanyActions from "@/components/admin/CompanyActions";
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
  hide_email?: boolean;
  hide_phone?: boolean;
  listed: boolean;
  member: boolean;
  tender_hidden: boolean;
  verified: boolean;
  verified_note: string | null;
  completion?: number;
  askedAt?: string | null;
  askedTimes?: number;
  missing?: string[];
  tips?: { key: string; label: string; tip: string; gain: number }[];
  logo?: boolean;
  products?: number;
}

const EMPTY = { name: "", type: "", city: "", state: "", pincode: "", country: "India", trades: "", website: "", contact_name: "", designation: "", email: "", phone: "", address: "", hide_email: false, hide_phone: false };
type Form = typeof EMPTY;
type TextKey = Exclude<keyof Form, "hide_email" | "hide_phone">;

const FIELDS: [TextKey, string, number, string?][] = [
  ["city", "City *", 120],
  ["pincode", "PIN code", 6, "400001"],
  ["website", "Website", 300, "www.company.in"],
  ["contact_name", "Contact person", 120],
  ["designation", "Designation", 100, "Managing Partner, Estimator"],
  ["email", "Contact email *", 200],
  ["phone", "Contact phone *", 40, "+91"],
];

// The company screen's tabs, in the order of the public company page. Basic details come first; the rest need the company to be saved.
type Slide = { id?: string; url: string; data?: string };
type Tab = "basic" | Exclude<ProfilePart, "all"> | "reviews";
const TABS: [Tab, string][] = [
  ["basic", "Basic details"],
  ["about", "About Us"],
  ["projects", "Projects"],
  ["business", "Business"],
  ["services", "Services"],
  ["areas", "Areas"],
  ["credentials", "Credentials"],
  ["reviews", "Reviews"],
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
  const [tab, setTab] = useState<Tab>("basic");
  const formRef = useRef<HTMLFormElement>(null);
  const [current, setCurrent] = useState<{ name: string; slug: string; listed: boolean; member: boolean } | null>(null); // the company being edited
  // The cover picture and logo chosen in the form (shrunk, sent once the company is saved) and the ones the edited company already has.
  // The cover slideshow: the pictures the company has (id) and the ones just chosen (data, sent when it is saved); the ids taken out are removed on save.
  const [slides, setSlides] = useState<Slide[]>([]);
  const [removedSlides, setRemovedSlides] = useState<string[]>([]);
  const [logo, setLogo] = useState("");
  const [saved, setSaved] = useState<{ logo: string | null }>({ logo: null });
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
  // Edit and Logo & products on the other admin screens come here with the company in the address (?edit=ID or ?profile=ID): open it.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const wantEdit = Number(sp.get("edit"));
    const wantProfile = Number(sp.get("profile"));
    if (!wantEdit && !wantProfile) return;
    fetch(`/api/admin/companies?id=${wantEdit || wantProfile}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ companies: Company[] }>) : null))
      .then((j) => {
        const c = j?.companies[0];
        if (c) edit(c, wantEdit ? "basic" : "services");
      })
      .catch(() => undefined);
  }, []);
  // Searches a moment after the typing stops.
  useEffect(() => {
    const t = setTimeout(() => void load(filter), 300);
    return () => clearTimeout(t);
  }, [filter, load]);

  async function send(body: Record<string, unknown>, done: string): Promise<{ id: number; name: string; slug?: string } | null> {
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

  /** Opens a company for editing on the tab asked for. */
  async function openCompany(id: number, to: Tab) {
    try {
      const r = await fetch(`/api/admin/companies?id=${id}`, { cache: "no-store" });
      const c = r.ok ? ((await r.json()) as { companies: Company[] }).companies[0] : null;
      if (c) edit(c, to, false);
    } catch {
      /* the list below still has it: Edit opens it */
    }
  }

  /**
   * Saves the form. "publish" puts the company on the public pages (a draft is published); "draft" saves it hidden, so it can be finished and previewed first.
   * A company a member added cannot be hidden or shown from here, so it is only saved.
   */
  async function save(mode: "publish" | "draft"): Promise<{ id: number; slug?: string } | null> {
    const adding = !editing;
    const wasListed = current?.listed ?? true;
    const ownRecord = !current?.member;
    const company = await send({ action: editing ? "update" : "create", id: editing, ...form }, editing ? "Company updated." : "Company added to the directory.");
    if (!company) return null;
    // The pictures go on the saved company. A failure here does not undo the company.
    const failed: string[] = [];
    if (logo && !(await profile(company.id, { action: "logo", image: logo }))) failed.push("logo");
    // Taken-out pictures go first so the five-picture limit leaves room for the new ones, then the new ones in the order they were chosen.
    let coverFailed = false;
    for (const id of removedSlides) if (!(await profile(company.id, { action: "cover_remove", image_id: id }))) coverFailed = true;
    for (const sl of slides) if (sl.data && !(await profile(company.id, { action: "cover_add", image: sl.data }))) coverFailed = true;
    if (coverFailed) failed.push("cover pictures");
    let note = adding ? "Company added to the directory. Now complete its profile: About Us, Projects, Business, Services, Areas and Credentials." : "Company updated.";
    if (ownRecord && mode === "draft" && (adding || wasListed) && (await send({ action: "hide", id: company.id }, ""))) note = `${adding ? "Saved" : "Saved and hidden"} as a draft. It is not on the public pages until you publish it.${adding ? " Now complete its profile: About Us, Projects, Business, Services, Areas and Credentials." : ""}`;
    else if (ownRecord && mode === "draft") note = "Draft saved. It is not on the public pages until you publish it.";
    else if (ownRecord && mode === "publish" && !adding && !wasListed && (await send({ action: "show", id: company.id }, ""))) note = "Company published.";
    // Stay on the company: a new one goes on to About Us, the rest of its profile.
    await openCompany(company.id, adding ? "about" : "basic");
    setMsg(failed.length ? { ok: false, text: `The company was saved, but the ${failed.join(" and ")} could not be saved. Add ${failed.length > 1 ? "them" : "it"} again under Basic details.` } : { ok: true, text: note });
    return company;
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void save("publish");
  }

  /** The preview page of the real company page, in a new tab. A company not saved yet is saved as a draft first; one that is saved is shown as it was last saved. */
  async function preview() {
    if (!editing && !formRef.current?.reportValidity()) return;
    const tabWindow = window.open("about:blank", "_blank"); // opened now, while the click still counts, and pointed at the page once it is saved
    const slug = editing ? current?.slug : (await save("draft"))?.slug;
    if (slug && tabWindow) tabWindow.location.href = `/admin/preview/company/${slug}`;
    else tabWindow?.close();
  }

  function close() {
    setEditing(null);
    setCurrent(null);
    setTab("basic");
    setForm(EMPTY);
    setMsg(null);
    setSlides([]);
    setRemovedSlides([]);
    setLogo("");
    setSaved({ logo: null });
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

  function edit(c: Company, to: Tab = "basic", scroll = true) {
    setEditing(c.id);
    setCurrent({ name: c.name, slug: c.slug, listed: c.listed, member: c.member });
    setTab(to);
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
      hide_email: Boolean(c.hide_email),
      hide_phone: Boolean(c.hide_phone),
    });
    setSlides([]);
    setRemovedSlides([]);
    setLogo("");
    setSaved({ logo: null });
    // Its logo and cover pictures, to show and to keep when only something else is changed.
    fetch(`/api/admin/companies/profile?id=${c.id}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p: { cover_ids?: string[]; logo_id: string | null } | null) => {
        if (!p) return;
        setSaved({ logo: imageUrl(p.logo_id) });
        setSlides((p.cover_ids ?? []).map((id) => ({ id, url: imageUrl(id)! })));
      })
      .catch(() => {});
    if (scroll) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const set = (k: TextKey, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const setHide = (k: "hide_email" | "hide_phone", v: boolean) => setForm((f) => ({ ...f, [k]: v }));
  const bad = (f: string) => (msg && !msg.ok && msg.field === f ? " border-red-400" : "");

  return (
    <div className="mt-6 space-y-8">
      <section id="add" className="scroll-mt-4 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">{editing && current ? `Edit company: ${current.name}` : "Add a company"}{editing && current && !current.listed && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Draft: hidden</span>}</h2>
          {editing && (
            <button type="button" className={btn} onClick={close}>
              Close
            </button>
          )}
        </div>
        <nav className="mt-3 flex gap-1 overflow-x-auto border-b border-slate-200" aria-label="Company profile">
          {TABS.map(([key, label], i) => {
            const locked = !editing && key !== "basic";
            const on = tab === key;
            return (
              <button
                key={key}
                type="button"
                disabled={locked}
                aria-current={on ? "page" : undefined}
                title={locked ? "Save the basic details first" : undefined}
                onClick={() => { setTab(key); setMsg(null); }}
                className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-sm ${on ? "border-slate-900 font-semibold text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"} disabled:cursor-not-allowed disabled:text-slate-300`}
              >
                <span className="mr-1 text-xs text-slate-400">{i + 1}</span>
                {label}
              </button>
            );
          })}
        </nav>
        {!editing && <p className="mt-2 text-xs text-slate-500">Start with the basic details. Once the company is added, the other tabs open: About Us, Projects, Business, Services, Areas, Credentials and Reviews.</p>}
        {msg && tab !== "basic" && (
          <p role="status" className={`mt-3 rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"}`}>
            {msg.text}
          </p>
        )}

        {tab === "reviews" && editing && current && (
          <div className="mt-4 text-sm text-slate-700">
            <p>Reviews are written by signed-in members on the company page and show there at once. You cannot write one here. Hide one that is abusive, off topic or not genuine.</p>
            <p className="mt-3 flex flex-wrap gap-3">
              <a className="font-medium text-slate-900 underline underline-offset-2" href="/admin/reviews">
                Open the reviews to hide or show
              </a>
              {current.listed && (
                <a className="font-medium text-slate-900 underline underline-offset-2" href={`/contractor/${current.slug}#reviews`} target="_blank" rel="noreferrer">
                  See them on the company page
                </a>
              )}
            </p>
          </div>
        )}
        {tab !== "basic" && tab !== "reviews" && editing && (
          <div className="mt-4">
            <CompanyProfileEditor key={`${editing}-${tab}`} endpoint="/api/admin/companies/profile" companyId={editing} part={tab} />
          </div>
        )}

        {tab === "basic" && (
        <form ref={formRef} onSubmit={submit}>
        <div className="mt-3">
          <div className="relative">
            <CoverSlideshow images={slides.map((x) => x.url)} alt="Cover picture" className="h-48 rounded-lg border border-slate-200 sm:h-72" />
            <label className={`absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 shadow ${slides.length >= MAX_COVERS ? "opacity-60" : "cursor-pointer hover:bg-slate-100"}`}>
              <ImagePlus className="h-4 w-4" aria-hidden />
              {slides.length ? "Add another picture" : "Add cover picture"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label="Add a cover picture"
                disabled={slides.length >= MAX_COVERS}
                className="sr-only"
                onChange={(e) => {
                  void pick(e.target.files?.[0], [1600, 1280, 1000, 760], (image) => setSlides((list) => (list.length >= MAX_COVERS ? list : [...list, { url: image, data: image }])));
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          {slides.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-2">
              {slides.map((x, i) => (
                <li key={x.id ?? x.url.slice(-40) + i} className="relative h-16 w-24 overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element -- the chosen picture, or one served from this site's database */}
                  <img src={x.url} alt={`Cover picture ${i + 1}`} className="h-full w-full object-cover" />
                  <span className="absolute bottom-0 left-0 bg-black/60 px-1.5 text-[10px] font-medium text-white">{i + 1}</span>
                  <button
                    type="button"
                    aria-label={`Remove cover picture ${i + 1}`}
                    onClick={() => {
                      if (x.id) setRemovedSlides((r) => [...r, x.id!]);
                      setSlides((list) => list.filter((y) => y !== x));
                    }}
                    className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80"
                  >
                    <X className="h-3 w-3" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1.5 text-xs text-slate-500">
            Cover pictures <span className="text-slate-400">(optional)</span>: up to {MAX_COVERS} wide pictures of the company&apos;s work or office. With more than one, the top of its page shows them as a slideshow ({slides.length} of {MAX_COVERS} added). Saved when you save the company.
          </p>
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
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 sm:col-span-2">
            <p className="text-sm font-medium text-slate-700">Show on the directory</p>
            <div className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
              {([["hide_email", "Contact e-mail"], ["hide_phone", "Contact phone number"]] as const).map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 text-sm text-slate-800">
                  <input type="checkbox" role="switch" checked={!form[k]} onChange={(e) => setHide(k, !e.target.checked)} />
                  {label}: <b>{form[k] ? "hidden" : "shown"}</b>
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-500">A hidden e-mail or phone is not shown on the company page, to members or on tenders published under the company&apos;s name; it stays on file here, and enquiries still reach the e-mail.</p>
          </div>
          <div className="sm:col-span-2">
            <TradePicker value={form.trades} onChange={(v) => set("trades", v)} companyType={typeLabel(form.type)} />
          </div>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Address *
            <textarea className={input + bad("address")} required rows={2} value={form.address} onChange={(e) => set("address", e.target.value)} maxLength={400} />
          </label>
        </div>
        <p className="mt-2 text-xs text-slate-500">In the directory, signed-in members see the contact in full and visitors a masked part. On tenders published under this company&apos;s name, everyone sees it unless you hide that e-mail or phone above. Add contact details only when the company publishes them or agreed.</p>
        {msg && (
          <p role="status" className={`mt-3 rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"}`}>
            {msg.text}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="submit" disabled={busy} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {editing ? (current && !current.listed && !current.member ? "Publish" : "Save changes") : "Add company"}
          </button>
          {!current?.member && (
            <button
              type="button"
              disabled={busy}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              title={current?.listed ? "Saves your changes and takes the company off the public pages until you publish it" : "Saves the company without putting it on the public pages"}
              onClick={() => { if (formRef.current?.reportValidity()) void save("draft"); }}
            >
              {editing && current && !current.listed ? "Save draft" : "Save as draft"}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            title={editing ? "Opens the company page as it was last saved" : "Saves the company as a draft and opens its page"}
            onClick={() => void preview()}
          >
            Preview
          </button>
          {editing && (
            <button type="button" className={btn} onClick={close}>
              Cancel
            </button>
          )}
        </div>
        <p className="mt-2 text-xs text-slate-500">
          A draft is saved but hidden: it is not on the public pages, and only you can see its preview. {editing ? "Preview shows what is saved, so save first to see your latest changes." : "Preview saves a new company as a draft first."}
        </p>
        </form>
        )}
      </section>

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
                      <AskToComplete id={c.id} percent={c.completion} tips={c.tips} hasEmail={Boolean(c.email) || c.member} askedAt={c.askedAt} onSent={() => void load(filter)} />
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
                      <CompanyActions
                        c={c}
                        onChanged={() => void load(filter)}
                        onEdit={() => edit(c)}
                        onProducts={() => edit(c, "services")}
                        onMessage={(m) => setMsg(m)}
                      />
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
