"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { notifySessionChange, useSession } from "@/lib/use-session";
import { showToast } from "@/components/Toaster";
import { COMPANY_TYPES, STATES } from "@/lib/data";
import { COUNTRIES, dialCodeFor, marketForCountry } from "@/lib/roles";
import { startingChoice } from "@/lib/listing-start";

// One page to add a company to the Bidcore directory: the company, and the person to contact for tender invites (name, designation, verified email, mobile).
// There is no app account to create. Verifying the e-mail with a one-time code is what keeps the directory real (the mobile number is not verified); the saved company is copied to
// the BidcoreAI India contractor database (api/company-info), where the Add Tenderers search finds it.

interface Card {
  companyName: string;
  companyType: string;
  country: string; // ISO 3166-1 alpha-2, India by default
  state: string;
  city: string;
  trades: string;
  website: string;
  about: string;
  listed: boolean;
  cin: string; // optional, India only: recognises the company, never shown publicly
  gstin: string;
}

const EMPTY: Card = { companyName: "", companyType: "", country: "IN", state: "", city: "", trades: "", website: "", about: "", listed: true, cin: "", gstin: "" };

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

export default function AddCompanyForm() {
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
  const [done, setDone] = useState<null | { listedInDirectory: boolean }>(null);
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
        if (c)
          setCard({
            companyName: c.companyName ?? "",
            companyType: c.companyType ?? "",
            country: "IN",
            state: c.state ?? "",
            city: c.city ?? "",
            trades: (c.trades ?? []).join(", "),
            website: c.website ?? "",
            about: c.about ?? "",
            listed: c.listed !== false,
            cin: "",
            gstin: "",
          });
        const idn = d.identifiers;
        if (idn) setCard((x) => ({ ...x, cin: idn.cin ?? "", gstin: idn.gstin ?? "" }));
        if (d.contactChoice) setShow(d.contactChoice);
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
    setDone({ listedInDirectory: !!json.listedInDirectory });
    const saved = json.listedInDirectory ? "Company added to the Bidcore directory." : "Company details saved.";
    showToast(verifiedHere.current ? `Sign-up successful! ${saved}` : saved);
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
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-8">
        <h2 className="text-lg font-semibold text-emerald-800">{done.listedInDirectory ? "Your company is added to the Bidcore directory." : "Your company details are saved."}</h2>
        <p className="mt-2 text-sm text-emerald-700">
          {done.listedInDirectory
            ? `${card.companyName || "Your company"} is now listed under Find Contractors on Bidcore.in. ${show.showPhone && show.showEmail ? "Signed-in members can see your phone and email." : show.showPhone ? "Signed-in members can see your phone; your email is hidden." : show.showEmail ? "Signed-in members can see your email; your phone is hidden." : "Your phone and email are hidden."}`
            : `${card.companyName || "Your company"} is saved. It is not shown in Find Contractors, either because you chose not to list it or because the directory could not be updated; save again to retry.`}
        </p>
        <p className="mt-2 text-sm text-emerald-700">Next, on My Company: add your logo, search keywords, business details, and products or services with rates.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/my-company" className="rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light">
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
      <form onSubmit={verify} className="space-y-5 rounded-lg border border-slate-200 bg-white p-6">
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
          <label className="block text-sm font-medium text-slate-700">
            Website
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
        <label className="block text-sm font-medium text-slate-700">
          Trades / specializations <span className="font-normal text-slate-400">(separated by commas)</span>
          <input className={input} value={card.trades} onChange={(e) => set("trades", e.target.value)} placeholder="Civil, MEP, Roads & Highways" />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          About your company
          <textarea className={input} rows={3} value={card.about} onChange={(e) => set("about", e.target.value)} maxLength={4000} />
        </label>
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
                    placeholder={dialOf === "IN" ? "10-digit mobile number" : "Phone number"}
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
