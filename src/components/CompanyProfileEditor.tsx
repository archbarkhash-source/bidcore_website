"use client";

import { ImagePlus } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import BusinessDetailsForm from "@/components/BusinessDetailsForm";
import { RATE_UNITS, imageUrl, rateText, type BusinessDetails } from "@/lib/company-profile-core";
import { shrinkImage } from "@/lib/shrink-image";
import KeywordPicker from "@/components/KeywordPicker";

// Logo, search keywords, coverage radius, business details, products and services of one company. Used on My Company (the member's own) and on the admin's Companies screen.
interface Product {
  id: number;
  kind: "product" | "service";
  name: string;
  description: string | null;
  rate: number | null;
  unit: string | null;
  image_id: string | null;
}
interface Project {
  id: number;
  title: string;
  location: string | null;
  year: number | null;
  description: string | null;
  image_id: string | null;
}
interface Profile {
  business: BusinessDetails;
  cover_id: string | null;
  projects: Project[];
  keywords: string[];
  radius_km: number | null;
  logo_id: string | null;
  products: Product[];
}

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const primary = "rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50";
/** The picture of a project or a product: a preview, with Add image / Change image and Remove. The chosen file reaches `onFile`; the form keeps the shrunk picture. */
function PictureField({ value, onFile, onClear }: { value: string; onFile: (file: File | undefined) => void; onClear: () => void }) {
  return (
    <div className="sm:col-span-2">
      <span className="block text-sm font-medium text-slate-700">
        Image <span className="font-normal text-slate-400">(optional; JPG, PNG or WebP)</span>
      </span>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <div className="flex h-24 w-32 items-center justify-center overflow-hidden rounded-md border border-dashed border-slate-300 bg-white text-xs text-slate-400">
          {/* eslint-disable-next-line @next/next/no-img-element -- the chosen picture, before it is saved */}
          {value ? <img src={value} alt="Chosen image" className="h-full w-full object-cover" /> : "No image yet"}
        </div>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:border-slate-700">
          <ImagePlus className="h-4 w-4" aria-hidden />
          {value ? "Change image" : "Add image"}
          <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Add an image" className="sr-only" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {value && (
          <button type="button" onClick={onClear} className="text-sm font-medium text-slate-600 hover:underline">
            Remove image
          </button>
        )}
      </div>
    </div>
  );
}

const EMPTY_PROJECT = { title: "", location: "", year: "", description: "", image: "" };
const EMPTY_PRODUCT = { kind: "product", name: "", rate: "", unit: "sq.ft", description: "", image: "" };

/** Which part of the profile to show: the whole editor, or one tab of the admin's company screen (About Us, Projects, Business, Services, Areas, Credentials). */
export type ProfilePart = "all" | "about" | "projects" | "business" | "services" | "areas" | "credentials";

export default function CompanyProfileEditor({ endpoint, companyId, part = "all" }: { endpoint: string; companyId?: number; part?: ProfilePart }) {
  const show = (p: ProfilePart) => part === "all" || part === p;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [keywords, setKeywords] = useState("");
  const [radius, setRadius] = useState("");
  const [product, setProduct] = useState(EMPTY_PRODUCT);
  const [project, setProject] = useState(EMPTY_PROJECT);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const url = companyId ? `${endpoint}?id=${companyId}` : endpoint;

  const load = useCallback(
    () =>
      fetch(url, { cache: "no-store" })
        .then(async (r) => {
          const j = await r.json();
          if (!r.ok) throw new Error(j.error);
          setProfile(j);
          return j as Profile;
        })
        .catch((e) => {
          setMsg({ ok: false, text: e?.message || "The profile could not be loaded." });
          return null;
        }),
    [url],
  );
  useEffect(() => {
    void load().then((p) => {
      if (!p) return;
      setKeywords(p.keywords.join(", "));
      setRadius(p.radius_km ? String(p.radius_km) : "");
    });
  }, [load]);

  async function send(body: Record<string, unknown>, done: string): Promise<boolean> {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, id: companyId }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg({ ok: false, text: j.error ?? "That did not work." });
        return false;
      }
      setMsg({ ok: true, text: done });
      await load();
      return true;
    } catch {
      setMsg({ ok: false, text: "That did not work. Check your connection and try again." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function picture(file: File | undefined, done: (dataUrl: string) => void) {
    if (!file) return;
    try {
      done(await shrinkImage(file));
    } catch {
      setMsg({ ok: false, text: "This picture could not be used. Choose a JPG, PNG or WebP picture." });
    }
  }

  async function addProduct(e: FormEvent) {
    e.preventDefault();
    if (await send({ action: "add_product", ...product, image: product.image || undefined }, "Added to your list.")) {
      setProduct(EMPTY_PRODUCT);
    }
  }

  async function addProject(e: FormEvent) {
    e.preventDefault();
    if (await send({ action: "add_project", ...project, image: project.image || undefined }, "Project added.")) {
      setProject(EMPTY_PROJECT);
    }
  }

  const setP = (k: keyof typeof EMPTY_PROJECT, v: string) => setProject((p) => ({ ...p, [k]: v }));
  const set = (k: keyof typeof EMPTY_PRODUCT, v: string) => setProduct((p) => ({ ...p, [k]: v }));
  const cover = imageUrl(profile?.cover_id);
  const logo = imageUrl(profile?.logo_id);

  return (
    <div className="space-y-6">
      {msg && (
        <p role="status" className={`rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"}`}>
          {msg.text}
        </p>
      )}

      {part === "all" && (
      <section>
        <h3 className="text-sm font-semibold text-slate-900">Company logo</h3>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white text-xs text-slate-400">
            {/* eslint-disable-next-line @next/next/no-img-element -- served from this site's database */}
            {logo ? <img src={logo} alt="Company logo" className="h-full w-full object-contain" /> : "No logo"}
          </div>
          <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload a logo" disabled={busy} className="text-sm" onChange={(e) => { void picture(e.target.files?.[0], (image) => void send({ action: "logo", image }, "Logo saved.")); e.target.value = ""; }} />
          {logo && (
            <button type="button" className={btn} disabled={busy} onClick={() => send({ action: "logo", image: null }, "Logo removed.")}>
              Remove logo
            </button>
          )}
        </div>
      </section>
      )}

      {part === "all" && (
      <section>
        <h3 className="text-sm font-semibold text-slate-900">Cover picture</h3>
        <p className="text-xs text-slate-500">The wide picture at the top of your company page: your best work or your team.</p>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <div className="flex h-20 w-44 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white text-xs text-slate-400">
            {/* eslint-disable-next-line @next/next/no-img-element -- served from this site's database */}
            {cover ? <img src={cover} alt="Cover" className="h-full w-full object-cover" /> : "No cover"}
          </div>
          <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload a cover picture" disabled={busy} className="text-sm" onChange={(e) => { const f = e.target.files?.[0]; if (f) { void shrinkImage(f, [1600, 1280, 1000, 760]).then((image) => send({ action: "cover", image }, "Cover picture saved."), () => setMsg({ ok: false, text: "This picture could not be used. Choose a JPG, PNG or WebP picture." })); } e.target.value = ""; }} />
          {cover && (
            <button type="button" className={btn} disabled={busy} onClick={() => send({ action: "cover", image: null }, "Cover picture removed.")}>
              Remove cover
            </button>
          )}
        </div>
      </section>
      )}

      {show("areas") && (
      <form onSubmit={(e) => { e.preventDefault(); void send({ action: "details", keywords, radius_km: radius }, "Saved."); }} className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <KeywordPicker value={keywords} onChange={setKeywords} />
        <label className="block text-sm font-medium text-slate-700">
          Radius covered (km)
          <input className={input} inputMode="numeric" value={radius} onChange={(e) => setRadius(e.target.value.replace(/\D/g, ""))} placeholder="50" />
        </label>
        <div className="sm:col-span-2">
          <button type="submit" disabled={busy || !profile} className={primary}>
            Save keywords and radius
          </button>
        </div>
      </form>
      )}

      {profile && (part === "all" || part === "about" || part === "business" || part === "credentials") && (
        <BusinessDetailsForm key={part} part={part} initial={profile.business} busy={busy} save={(business) => void send({ action: "business", ...business }, part === "about" ? "About us saved." : part === "credentials" ? "Credentials saved." : "Business details saved.")} />
      )}

      {show("services") && (
      <section>
        <h3 className="text-sm font-semibold text-slate-900">Products and services</h3>
        {profile && profile.products.length > 0 && (
          <ul className="mt-2 divide-y divide-slate-100 rounded-md border border-slate-200 bg-white">
            {profile.products.map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-3">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element -- served from this site's database */}
                  {p.image_id && <img src={imageUrl(p.image_id)!} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium text-slate-900">{p.name}</p>
                  <p className="text-xs text-slate-500">
                    {p.kind === "service" ? "Service" : "Product"} · {rateText(p)}
                  </p>
                </div>
                <button type="button" className={btn} disabled={busy} onClick={() => send({ action: "remove_product", product_id: p.id }, "Removed.")}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={addProduct} className="mt-3 grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Type
            <select className={input} value={product.kind} onChange={(e) => set("kind", e.target.value)}>
              <option value="product">Product</option>
              <option value="service">Service</option>
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Name *
            <input className={input} value={product.name} onChange={(e) => set("name", e.target.value)} maxLength={120} placeholder="Epoxy floor coating, 2 mm" required />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Rate in ₹ <span className="font-normal text-slate-400">(empty = on request)</span>
            <input className={input} inputMode="decimal" value={product.rate} onChange={(e) => set("rate", e.target.value)} placeholder="38" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Per
            <select className={input} value={product.unit} onChange={(e) => set("unit", e.target.value)}>
              {RATE_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Description
            <input className={input} value={product.description} onChange={(e) => set("description", e.target.value)} maxLength={400} />
          </label>
          <PictureField value={product.image} onFile={(f) => void picture(f, (image) => set("image", image))} onClear={() => set("image", "")} />
          <div className="sm:col-span-2">
            <button type="submit" disabled={busy || !profile} className={primary}>
              Add to the list
            </button>
          </div>
        </form>
      </section>
      )}

      {show("projects") && (
      <section>
        <h3 className="text-sm font-semibold text-slate-900">Projects</h3>
        <p className="text-xs text-slate-500">Work you have done, with a picture. Shown on your company page as you describe it.</p>
        {profile && profile.projects.length > 0 && (
          <ul className="mt-2 divide-y divide-slate-100 rounded-md border border-slate-200 bg-white">
            {profile.projects.map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-3">
                <div className="h-12 w-16 shrink-0 overflow-hidden rounded bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element -- served from this site's database */}
                  {p.image_id && <img src={imageUrl(p.image_id)!} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium text-slate-900">{p.title}</p>
                  <p className="text-xs text-slate-500">{[p.location, p.year].filter(Boolean).join(" · ")}</p>
                </div>
                <button type="button" className={btn} disabled={busy} onClick={() => send({ action: "remove_project", project_id: p.id }, "Project removed.")}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addProject} className="mt-3 grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Project name *
            <input className={input} value={project.title} onChange={(e) => setP("title", e.target.value)} maxLength={120} placeholder="Epoxy flooring, 12,000 sq.ft warehouse" required />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Location
            <input className={input} value={project.location} onChange={(e) => setP("location", e.target.value)} maxLength={120} placeholder="Pune" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Year
            <input className={input} inputMode="numeric" maxLength={4} value={project.year} onChange={(e) => setP("year", e.target.value.replace(/\D/g, ""))} placeholder="2025" />
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Description
            <input className={input} value={project.description} onChange={(e) => setP("description", e.target.value)} maxLength={600} />
          </label>
          <PictureField value={project.image} onFile={(f) => void picture(f, (image) => setP("image", image))} onClear={() => setP("image", "")} />
          <div className="sm:col-span-2">
            <button type="submit" disabled={busy || !profile} className={primary}>
              Add project
            </button>
          </div>
        </form>
      </section>
      )}
    </div>
  );
}
