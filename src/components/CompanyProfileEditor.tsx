"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import BusinessDetailsForm from "@/components/BusinessDetailsForm";
import { MAX_IMAGE_BYTES, RATE_UNITS, imageUrl, rateText, type BusinessDetails } from "@/lib/company-profile-core";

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
interface Profile {
  business: BusinessDetails;
  keywords: string[];
  radius_km: number | null;
  logo_id: string | null;
  products: Product[];
}

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const primary = "rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50";
const EMPTY_PRODUCT = { kind: "product", name: "", rate: "", unit: "sq.ft", description: "", image: "" };

/** The chosen picture, shrunk in the browser until it is small enough to send, as a data address. */
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  for (const side of [900, 700, 500, 350]) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/webp", 0.82); // keeps a logo's transparent background
    if (url.length * 0.75 < MAX_IMAGE_BYTES) return url;
  }
  throw new Error("too large");
}

export default function CompanyProfileEditor({ endpoint, companyId }: { endpoint: string; companyId?: number }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [keywords, setKeywords] = useState("");
  const [radius, setRadius] = useState("");
  const [product, setProduct] = useState(EMPTY_PRODUCT);
  const [fileKey, setFileKey] = useState(0); // a new key empties the file box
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
      done(await shrink(file));
    } catch {
      setMsg({ ok: false, text: "This picture could not be used. Choose a JPG, PNG or WebP picture." });
    }
  }

  async function addProduct(e: FormEvent) {
    e.preventDefault();
    if (await send({ action: "add_product", ...product, image: product.image || undefined }, "Added to your list.")) {
      setProduct(EMPTY_PRODUCT);
      setFileKey((k) => k + 1);
    }
  }

  const set = (k: keyof typeof EMPTY_PRODUCT, v: string) => setProduct((p) => ({ ...p, [k]: v }));
  const logo = imageUrl(profile?.logo_id);

  return (
    <div className="space-y-6">
      {msg && (
        <p role="status" className={`rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"}`}>
          {msg.text}
        </p>
      )}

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

      <form onSubmit={(e) => { e.preventDefault(); void send({ action: "details", keywords, radius_km: radius }, "Saved."); }} className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <label className="block text-sm font-medium text-slate-700">
          Search keywords <span className="font-normal text-slate-400">(separated by commas)</span>
          <input className={input} value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="Flooring Contractor, Epoxy, Vinyl Flooring" />
        </label>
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

      {profile && <BusinessDetailsForm initial={profile.business} busy={busy} save={(business) => void send({ action: "business", ...business }, "Business details saved.")} />}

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
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Picture
            <input key={fileKey} type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block text-sm" onChange={(e) => void picture(e.target.files?.[0], (image) => set("image", image))} />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={busy || !profile} className={primary}>
              Add to the list
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
