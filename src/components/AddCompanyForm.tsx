"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImagePlus } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { notifySessionChange, useSession } from "@/lib/use-session";
import { showToast } from "@/components/Toaster";
import { COMPANY_TYPES, STATES, normaliseCompanyType } from "@/lib/data";
import TradePicker from "@/components/TradePicker";
import { COUNTRIES, dialCodeFor, marketForCountry } from "@/lib/roles";
import { startingChoice } from "@/lib/listing-start";
import { shrinkImage } from "@/lib/shrink-image";
import { imageUrl } from "@/lib/company-profile-core";
import { setupHref } from "@/lib/profile-steps";

// One page to add a company to the Bidcore directory: the company, and the person to contact for tender invites (name, designation, verified email, mobile).
// There is no app account to create. Verifying the e-mail with a one-time code is what keeps the directory real (the mobile number is not verified); the saved company is copied to
// the BidcoreAI India contractor database (api/company-info), where the Add Tenderers search finds it.

interface Card {
  companyName: string;
  companyType: string;
  country: string; // ISO 3166-1 alpha-2, India by default
  state: string;
  city: string;
  pincode: string;
  address: string;
  trades: string;
  website: string;
  about: string;
  listed: boolean;
  cin: string; // optional, India only: recognises the company, never shown publicly
  gstin: string;
}

const EMPTY: Card = { companyName: "", companyType: "", country: "IN", state: "", city: "", pincode: "", address: "", trades: "", website: "", about: "", listed: true, cin: "", gstin: "" };

/** The sign-up role (lib/roles) that best matches a company type, for the OTP request. */
function roleForType(t: string): string {
  if (/supplier/i.test(t)) return "Vendor / Supplier";
  if (t === "Architect") return "Architect";
  if (t === "Real Estate Developer") return "Developer / Owner";
  if (t === "Construction Consultant" || t === "PMC") return "Consultant / PMC";
  if (t === "General Contractor" || t === "EPC Contractor") return "General Contractor";
  return "Subcontractor";
}

const input =
  "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10";

export default function AddCompanyForm({ continueTo }: { continueTo?: string }) {
  const session = useSession();
  // The e-mail and company type chosen on the Free Listing page. The form is first drawn after the session loads, so reading them here is safe.
  const [card, setCard] = useState<Card>(() => ({ ...EMPTY, companyType: startingChoice().type }));
  const [contact, setContact] = useState(() => ({ name: "", designation: "", email: startingChoice().email, phone: "" }));
  const [loaded, setLoaded] = useState(false);
  const [show, setShow] = useState({ showPhone: true, showEmail: true, showName: true }); // shown unless the member hides them
  const [step, setStep] = useState<"form" | "codes">("form");
  const [code, setCode] = useState("");
  const [phoneCode, setPhoneCode] = useState("");
  const [dialOf, setDialOf] = useState("IN"); // the country whose dial code the phone number uses (follows the company country until changed)
  const [phoneRequired, setPhoneRequired] = useState(false); // an SMS code is sent only to +91 mobiles
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0); // seconds until another code can be asked for
  const [error, setError] = useState("");
  const [field, setField] = useState("");
  const [done, setDone] = useState<null | { listedInDirectory: boolean; needsVerification?: boolean; logoFailed?: boolean; coverFailed?: boolean }>(null);
  const [cover, setCover] = useState(""); // a newly chosen cover picture (the wide banner), sent after the company is saved
  const [savedCover, setSavedCover] = useState<string | null>(null);
  const [coverError, setCoverError] = useState("");
  const [logo, setLogo] = useState(""); // a newly chosen logo (shrunk), sent after the company is saved
  const [savedLogo, setSavedLogo] = useState<string | null>(null); // the logo already on the company
  const [logoError, setLogoError] = useState("");
  const router = useRouter();
  const hadCompany = useRef(false); // the member already had a saved company when the form opened: they are editing, not setting up
  const verifiedHere = useRef(false); // signed in from this form: what was typed must not be replaced by what the server holds
  const sentTo = useRef(""); // email and mobile the last code was asked for

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // A signed-in member sees what they saved before (and is already verified).
  useEffect(() => {
    if (!session || verifiedHere.current) return;
    fetch("/api/company-info")
      .then((r) => r.json())
      .then((d) => {
        const c = d.company;
        // A type that no longer exists (MEP, Electrical, Plumbing, Structural, Interior Contractor) is now a specialty of Specialty Contractor.
        const kind = normaliseCompanyType(c?.companyType);
        const savedTrades: string[] = c?.trades ?? [];
        if (kind.specialty && !savedTrades.some((x) => x.toLowerCase() === kind.specialty!.toLowerCase())) savedTrades.unshift(kind.specialty);
        if (c) hadCompany.current = true;
        if (c)
          setCard({
            companyName: c.companyName ?? "",
            companyType: kind.type ?? "",
            country: "IN",
            state: c.state ?? "",
            city: c.city ?? "",
            pincode: d.pincode ?? "",
            address: d.address ?? "",
            trades: savedTrades.join(", "),
            website: c.website ?? "",
            about: c.about ?? "",
            listed: c.listed !== false,
            cin: "",
            gstin: "",
          });
        const idn = d.identifiers;
        if (idn) setCard((x) => ({ ...x, cin: idn.cin ?? "", gstin: idn.gstin ?? "" }));
        if (d.contactChoice) setShow(d.contactChoice);
        if (c)
          fetch("/api/company-profile", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((p) => {
              setSavedLogo(imageUrl(p?.logo_id));
              setSavedCover(imageUrl(p?.cover_id));
            })
            .catch(() => {});
        const k = d.contact;
        if (k) setContact((x) => ({ ...x, name: k.contactName ?? "", designation: k.designation ?? "" }));
        if (k?.country) {
          setCard((x) => ({ ...x, country: k.country }));
          setDialOf(k.country);
        }
      })
      .finally(() => setLoaded(true));
  }, [session]);

  const set = (k: keyof Card, v: string | boolean) => setCard((c) => ({ ...c, [k]: v }));
  const india = card.country === "IN";
  const setCountry = (code: string) => {
    setCard((c) => ({ ...c, country: code, state: code === "IN" || c.country === "IN" ? "" : c.state }));
    setDialOf(code);
  };
  const bad = (f: string) => (field === f ? " border-red-400" : "");
  const phoneFull = `${dialCodeFor(dialOf)} ${contact.phone.replace(/\D/g, "")}`;
  // A signed-in member's own name is the default contact person until they type another.
  const contactName = contact.name || session?.name || "";

  async function save() {
    const res = await fetch("/api/company-info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...card,
        trades: card.trades
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        contactName,
        designation: contact.designation,
        ...show,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? "Something went wrong. Please try again.");
      setField(json.field ?? "");
      setStep("form");
      return;
    }
    // The logo needs the saved company, so it goes now. A failure does not undo the company.
    let logoFailed = false;
    if (logo) {
      try {
        const up = await fetch("/api/company-profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logo", image: logo }) });
        if (up.ok) {
          setSavedLogo(logo);
          setLogo("");
        } else logoFailed = true;
      } catch {
        logoFailed = true;
      }
    }
    let coverFailed = false;
    if (cover) {
      try {
        const up = await fetch("/api/company-profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "cover", image: cover }) });
        if (up.ok) {
          setSavedCover(cover);
          setCover("");
        } else coverFailed = true;
      } catch {
        coverFailed = true;
      }
    }
    setDone({ listedInDirectory: !!json.listedInDirectory, needsVerification: !!json.needsVerification, logoFailed, coverFailed });
    const saved = json.needsVerification ? "Draft saved. Verify your contact to publish." : json.listedInDirectory ? "Company added to the Bidcore directory." : "Company details saved.";
    showToast(verifiedHere.current ? `Sign-up successful! ${saved}` : saved);
    // A company added for the first time goes straight on to step 2 (About Us) and the steps after it, each with Skip and Exit. A failed picture keeps this page so the message is read.
    if (!hadCompany.current && !logoFailed && !coverFailed && !json.needsVerification) router.push(setupHref("about", continueTo));
  }

  async function requestCode() {
    const res = await fetch("/api/signup/request-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: contactName,
        email: contact.email,
        phone: phoneFull,
        role: roleForType(card.companyType),
        companyName: card.companyName,
        city: card.city,
        country: marketForCountry(card.country),
        companyCountry: card.country,
        intent: "company",
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? "We couldn't send the code. Please try again.");
      setField(json.field ?? "");
      return false;
    }
    setPhoneRequired(json.phoneRequired === true);
    setCode("");
    setCooldown(30);
    sentTo.current = `${contact.email} ${phoneFull}`;
    return true;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setField("");
    setBusy(true);
    try {
      if (session) {
        await save();
        // Back from "Change details" within the resend wait: the code already sent still works.
      } else if ((cooldown > 0 && sentTo.current === `${contact.email} ${phoneFull}`) || (await requestCode())) {
        setStep("codes");
      }
    } catch {
      setError("Couldn't reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/signup/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: contact.email.trim().toLowerCase(), code, phoneCode: phoneRequired ? phoneCode : undefined }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Verification failed. Please try again.");
        return;
      }
      verifiedHere.current = true;
      setLoaded(true);
      notifySessionChange();
      await save();
    } catch {
      setError("Couldn't reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (session === undefined) return <p className="text-sm text-slate-400">Loading...</p>;

  if (done) {
    return (
      <div className="mx-auto max-w-2xl rounded-lg border border-emerald-200 bg-emerald-50 p-8">
        <h2 className="text-lg font-semibold text-emerald-800">{done.listedInDirectory ? "Your company is added to the Bidcore directory." : "Your company details are saved."}</h2>
        <p className="mt-2 text-sm text-emerald-700">
          {done.listedInDirectory
            ? `${card.companyName || "Your company"} is now listed under Find Contractors on Bidcore.in. ${show.showPhone && show.showEmail ? "Signed-in members can see your phone and email." : show.showPhone ? "Signed-in members can see your phone; your email is hidden." : show.showEmail ? "Signed-in members can see your email; your phone is hidden." : "Your phone and email are hidden."}`
            : `${card.companyName || "Your company"} is saved. It is not shown in Find Contractors, either because you chose not to list it or because the directory could not be updated; save again to retry.`}
        </p>
        {done.needsVerification && (
          <p className="mt-2 text-sm font-medium text-amber-900">
            Your company is saved as a draft. To publish it, verify the e-mail and the mobile number of your contact person under{" "}
            <Link href="/my-contacts" className="underline">
              My contacts
            </Link>
            .
          </p>
        )}
        {done.coverFailed && <p className="mt-2 text-sm font-medium text-amber-800">Your cover picture could not be saved. Add it again on My Company, under Basic details.</p>}
        {done.logoFailed && <p className="mt-2 text-sm font-medium text-amber-800">Your logo could not be saved. Add it again on My Company, under Basic details.</p>}
        <p className="mt-2 text-sm text-emerald-700">Step 1 of 8 is done. Next, on My Company: About Us, Projects, Business, Services, Areas and Credentials, one step at a time.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          {done.needsVerification && (
            <Link href="/my-contacts" className="rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light">
              Verify my contact
            </Link>
          )}
          <Link href={setupHref("about", continueTo)} className={done.needsVerification ? "px-3 py-2.5 text-sm font-medium text-slate-600 hover:text-brand-accent" : "rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light"}>
            Next: About Us
          </Link>
          {continueTo && (
            <Link href={continueTo} className="rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light">
              Continue to your free trial
            </Link>
          )}
          <Link href="/my-company" className="px-3 py-2.5 text-sm font-medium text-slate-600 hover:text-brand-accent">
            View my company
          </Link>
          <Link href="/contractors" className="px-3 py-2.5 text-sm font-medium text-slate-600 hover:text-brand-accent">
            Find contractors
          </Link>
          <button onClick={() => setDone(null)} className="px-3 py-2.5 text-sm font-medium text-slate-600 hover:text-brand-accent">
            Edit again
          </button>
        </div>
      </div>
    );
  }

  if (step === "codes") {
    return (
      <form onSubmit={verify} className="mx-auto max-w-xl space-y-5 rounded-lg border border-slate-200 bg-white p-6">
        <div className="rounded-md bg-slate-100 px-4 py-3 text-sm text-slate-700">
          We emailed a 6-digit code to <span className="font-semibold">{contact.email}</span>
          {phoneRequired && (
            <>
              {" "}and sent an SMS code to <span className="font-semibold">{phoneFull}</span>
            </>
          )}
          . {phoneRequired ? "Both expire" : "It expires"} in 10 minutes.
        </div>
        <label className="block text-sm font-medium text-slate-700">
          Email verification code *
          <input
            required
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className={`${input} text-center text-lg tracking-[0.5em]`}
            placeholder="······"
          />
        </label>
        {phoneRequired && (
        <label className="block text-sm font-medium text-slate-700">
          Mobile (SMS) verification code *
          <input
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={phoneCode}
            onChange={(e) => setPhoneCode(e.target.value.replace(/\D/g, ""))}
            className={`${input} text-center text-lg tracking-[0.5em]`}
            placeholder="······"
          />
        </label>
        )}
        <p className="text-xs text-slate-500">Not received? Check your spam folder, then use Resend code. Only the newest code works.</p>
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap items-center gap-4">
          <button
            disabled={busy || code.length !== 6 || (phoneRequired && phoneCode.length !== 6)}
            className="rounded-full bg-brand-accent px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-accent-light disabled:opacity-60"
          >
            {busy ? "Verifying…" : "Verify and add my company"}
          </button>
          <button
            type="button"
            disabled={busy || cooldown > 0}
            onClick={async () => {
              setError("");
              setBusy(true);
              try {
                await requestCode();
              } finally {
                setBusy(false);
              }
            }}
            className="text-sm font-medium text-slate-600 hover:text-brand-accent disabled:opacity-50"
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep("form");
              setError("");
            }}
            className="text-sm font-medium text-slate-600 hover:text-brand-accent"
          >
            Change details
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6 rounded-lg border border-slate-200 bg-white p-6">
      <section className="space-y-5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Company</h2>
        <div>
          <div className="relative h-48 overflow-hidden rounded-lg border border-slate-200 bg-gradient-to-br from-brand-navy to-slate-500 sm:h-72">
            {/* eslint-disable-next-line @next/next/no-img-element -- the chosen picture, or one served from this site's database */}
            {(cover || savedCover) && <img src={cover || savedCover!} alt="Cover picture" className="h-full w-full object-cover" />}
            <div className="absolute bottom-3 right-3 flex items-center gap-2">
              {cover && (
                <button type="button" onClick={() => setCover("")} className="rounded-md bg-white/90 px-3 py-1.5 text-sm font-medium text-slate-700 shadow hover:bg-white">
                  Remove
                </button>
              )}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 shadow hover:bg-slate-100 focus-within:ring-2 focus-within:ring-white">
                <ImagePlus className="h-4 w-4" aria-hidden />
                {cover || savedCover ? "Change cover picture" : "Add cover picture"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Upload a cover picture"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setCoverError("");
                    try {
                      setCover(await shrinkImage(file, [1600, 1280, 1000, 760]));
                    } catch {
                      setCoverError("This picture could not be used. Choose a JPG, PNG or WebP picture.");
                    }
                  }}
                />
              </label>
            </div>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Cover picture <span className="text-slate-400">(optional)</span>: a wide picture of your work or your office, shown across the top of your company page. You can add up to 5 later, under My Company, Basic details.
          </p>
          {coverError && <p className="mt-1 text-xs text-red-700">{coverError}</p>}
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-8">
        <aside aria-label="Company logo" className="lg:order-last">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center">
            <p className="text-sm font-medium text-slate-700">
              Company logo <span className="font-normal text-slate-400">(optional)</span>
            </p>
            <div className="mx-auto mt-3 flex h-36 w-36 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white text-xs text-slate-400">
              {/* eslint-disable-next-line @next/next/no-img-element -- the chosen picture, or one served from this site's database */}
              {logo || savedLogo ? <img src={logo || savedLogo!} alt="Company logo" className="h-full w-full object-contain" /> : "No logo"}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
              <label className="inline-block cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:border-brand-navy focus-within:ring-2 focus-within:ring-brand-navy/20">
                {logo || savedLogo ? "Change logo" : "Upload logo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Upload a company logo"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setLogoError("");
                    try {
                      setLogo(await shrinkImage(file));
                    } catch {
                      setLogoError("This picture could not be used. Choose a JPG, PNG or WebP picture.");
                    }
                  }}
                />
              </label>
              {logo && (
                <button type="button" onClick={() => setLogo("")} className="text-sm font-medium text-slate-600 hover:text-brand-accent hover:underline">
                  Remove
                </button>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-500">JPG, PNG or WebP. It shows on your company page.</p>
            {logoError && <p className="mt-1 text-xs text-red-700">{logoError}</p>}
          </div>
        </aside>
        <div className="space-y-5">
        <label className="block text-sm font-medium text-slate-700">
          Company name *
          <input required className={input + bad("companyName")} value={card.companyName} onChange={(e) => set("companyName", e.target.value)} maxLength={300} />
        </label>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Company type *
            <select required className={input + bad("companyType")} value={card.companyType} onChange={(e) => set("companyType", e.target.value)}>
              <option value="">Choose…</option>
              {COMPANY_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Country *
            <select required className={input + bad("country")} value={card.country} onChange={(e) => setCountry(e.target.value)}>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          {india ? (
            <label className="block text-sm font-medium text-slate-700">
              State *
              <select required className={input + bad("state")} value={card.state} onChange={(e) => set("state", e.target.value)}>
                <option value="">Choose…</option>
                {STATES.map((s) => (
                  <option key={s.slug}>{s.name}</option>
                ))}
              </select>
            </label>
          ) : (
            <label className="block text-sm font-medium text-slate-700">
              State / region
              <input className={input + bad("state")} value={card.state} onChange={(e) => set("state", e.target.value)} maxLength={100} />
            </label>
          )}
          <label className="block text-sm font-medium text-slate-700">
            City *
            <input required className={input} value={card.city} onChange={(e) => set("city", e.target.value)} maxLength={120} />
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Company address * <span className="font-normal text-slate-400">(street and area; shown on your public page with your city and PIN code)</span>
            <textarea required className={input + bad("address")} rows={2} maxLength={300} value={card.address} onChange={(e) => set("address", e.target.value)} placeholder="Plot 12, MIDC Industrial Area" />
          </label>
          {india && (
            <label className="block text-sm font-medium text-slate-700">
              PIN code *
              <input required pattern="[0-9]{6}" title="The 6-digit PIN code, for example 400001" className={input + bad("pincode")} inputMode="numeric" maxLength={6} value={card.pincode} onChange={(e) => set("pincode", e.target.value.replace(/\D/g, ""))} placeholder="400001" autoComplete="postal-code" />
            </label>
          )}
          <label className={`block text-sm font-medium text-slate-700${india ? "" : " sm:col-span-2"}`}>
            Website <span className="font-normal text-slate-400">(optional)</span>
            <input className={input + bad("website")} value={card.website} onChange={(e) => set("website", e.target.value)} placeholder="www.yourcompany.in" maxLength={300} />
          </label>
          {india && (
            <>
              <label className="block text-sm font-medium text-slate-700">
                CIN <span className="font-normal text-slate-400">(optional)</span>
                <input className={input + bad("cin")} value={card.cin} onChange={(e) => set("cin", e.target.value.toUpperCase())} placeholder="U45200TN2005PTC056789" maxLength={21} autoComplete="off" />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                GSTIN <span className="font-normal text-slate-400">(optional)</span>
                <input className={input + bad("gstin")} value={card.gstin} onChange={(e) => set("gstin", e.target.value.toUpperCase())} placeholder="33AABCS1234F1Z5" maxLength={15} autoComplete="off" />
              </label>
              <p className="text-xs text-slate-500 sm:col-span-2">
                Optional. Helps Bidcore recognise your company and avoid a duplicate listing. Never shown on your public card, never shared with other companies or programs.
              </p>
            </>
          )}
        </div>
        <TradePicker value={card.trades} onChange={(v) => set("trades", v)} companyType={card.companyType} />
        <label className="block text-sm font-medium text-slate-700">
          About your company *
          <textarea required className={input + bad("about")} rows={3} value={card.about} onChange={(e) => set("about", e.target.value)} maxLength={4000} />
        </label>
        </div>
        </div>
      </section>

      <section className="space-y-5 border-t border-slate-200 pt-6">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Point of contact for tender invites</h2>
          <p className="mt-1 text-sm text-slate-500">
            The person who should receive tender invitations. You choose below what other members can see.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Contact person *
            <input required className={input} value={contactName} onChange={(e) => setContact({ ...contact, name: e.target.value })} maxLength={120} autoComplete="name" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Designation *
            <input required className={input} value={contact.designation} onChange={(e) => setContact({ ...contact, designation: e.target.value })} placeholder="e.g. Managing Partner, Estimator" maxLength={100} />
          </label>
          {!session && (
            <>
              <label className="block text-sm font-medium text-slate-700">
                Email *
                <input required type="email" className={input + bad("email")} value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} placeholder="you@company.com" autoComplete="email" />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Mobile *
                <div className="mt-1 flex">
                  <select
                    aria-label="Country dial code"
                    value={dialOf}
                    onChange={(e) => setDialOf(e.target.value)}
                    className="w-28 shrink-0 rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-2 py-2 text-sm text-slate-700 outline-none focus:border-brand-navy"
                  >
                    {COUNTRIES.filter((c) => c.dial).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label} ({c.dial})
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    inputMode="numeric"
                    className={`${input.replace("mt-1 ", "")} rounded-l-none${bad("phone")}`}
                    value={contact.phone}
                    onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                    placeholder={dialOf === "IN" ? "10-digit number" : "Phone number"}
                    autoComplete="tel-national"
                  />
                </div>
              </label>
            </>
          )}
        </div>
        {!session && <p className="text-xs text-slate-500">We send a code to this email to confirm it is real. No account or payment is needed.</p>}
      </section>

      <label className="flex items-start gap-2.5 text-sm text-slate-700">
        <input type="checkbox" className="mt-1" checked={card.listed} onChange={(e) => set("listed", e.target.checked)} />
        <span>
          Show my company on Bidcore.in.
          <span className="block text-xs text-slate-500">Name, type, location, trades and website, plus the contact details you tick below.</span>
        </span>
      </label>

      {card.listed && (
        <fieldset className="space-y-2 pl-6 text-sm text-slate-700">
          <label className="flex items-center gap-2.5">
            <input type="checkbox" checked={show.showName} onChange={(e) => setShow({ ...show, showName: e.target.checked })} />
            Show the contact person&apos;s name and designation
          </label>
          <label className="flex items-center gap-2.5">
            <input type="checkbox" checked={show.showPhone} onChange={(e) => setShow({ ...show, showPhone: e.target.checked })} />
            Show my phone number
          </label>
          <label className="flex items-center gap-2.5">
            <input type="checkbox" checked={show.showEmail} onChange={(e) => setShow({ ...show, showEmail: e.target.checked })} />
            Show my email address
          </label>
          <p className="text-xs text-slate-500">
            In the directory, signed-in members see them in full and visitors only a blurred part. On tenders published under your company name, everyone sees them. Untick to hide.
            Members can still send you an enquiry from your company page; it is emailed to you without showing them a hidden address.
          </p>
        </fieldset>
      )}

      {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="flex items-center gap-3">
        <button disabled={busy || (!!session && !loaded)} className="rounded-full bg-brand-navy px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50">
          {busy ? "Please wait…" : session ? "Save company information" : "Verify and add my company"}
        </button>
        <Link href="/contractors" className="text-sm text-slate-500 hover:text-brand-accent">
          Cancel
        </Link>
      </div>
    </form>
  );
}
