"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// "My contacts": the people a company names as its points of contact (POCs), and the verification of each one's e-mail and mobile number. Talks only to /api/pocs.
// A contact is shown publicly one verified channel at a time; an unverified one stays here, marked Verification Pending, and is hidden from everyone else.
interface Poc {
  id: number;
  fullName: string;
  designation: string;
  department: string | null;
  email: string;
  mobileShown: string;
  mobile: string;
  isPrimary: boolean;
  emailVerifiedAt: string | null;
  mobileVerifiedAt: string | null;
  consent: boolean;
  visible: boolean;
  status: "admin_created" | "verification_pending" | "contact_verified";
  publicNow: { name: boolean; email: boolean; mobile: boolean };
}
interface State {
  pocs: Poc[];
  whatsapp: boolean;
  manualPending: number[];
  departments: string[];
  newCompany: boolean;
}
interface Mobile {
  code: string;
  link: string;
  expiresAt: string;
}

const field = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const primaryBtn = "rounded-full bg-brand-accent px-4 py-1.5 text-sm font-semibold text-white hover:bg-brand-accent-light disabled:opacity-50";
const EMPTY = { fullName: "", designation: "", department: "", email: "", mobile: "" };

async function call(body: Record<string, unknown>): Promise<{ ok: boolean; j: Record<string, unknown> & { error?: string } }> {
  try {
    const r = await fetch("/api/pocs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { ok: r.ok, j: await r.json().catch(() => ({})) };
  } catch {
    return { ok: false, j: { error: "That did not work. Check your connection and try again." } };
  }
}

const chip = (ok: boolean, label: string) => <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{label}</span>;

export default function PocManager() {
  const [s, setS] = useState<State | null>(null);
  const [failed, setFailed] = useState(false);
  const [form, setForm] = useState<{ id: number | null; v: typeof EMPTY } | null>(null);
  const [msg, setMsg] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [busy, setBusy] = useState("");
  const [codes, setCodes] = useState<Record<number, string>>({});
  const [mailSent, setMailSent] = useState<number[]>([]);
  const [mobile, setMobile] = useState<Record<number, Mobile>>({});
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(
    () =>
      fetch("/api/pocs", { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<State>) : Promise.reject()))
        .then((j) => {
          setS(j);
          setFailed(false);
          return j;
        })
        .catch(() => {
          setFailed(true);
          return null;
        }),
    [],
  );
  useEffect(() => {
    // fetched once when the page opens
    void load();
  }, [load]);

  // while a WhatsApp code is open, look every few seconds whether the message has arrived
  useEffect(() => {
    if (timer.current) clearInterval(timer.current);
    if (!Object.keys(mobile).length) return;
    timer.current = setInterval(async () => {
      const j = await load();
      if (!j) return;
      setMobile((m) => Object.fromEntries(Object.entries(m).filter(([id, x]) => !j.pocs.find((p) => p.id === Number(id))?.mobileVerifiedAt && new Date(x.expiresAt).getTime() > Date.now())));
    }, 4000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [mobile, load]);

  const say = (key: string, ok: boolean, text: string) => setMsg((m) => ({ ...m, [key]: { ok, text } }));
  async function act(key: string, body: Record<string, unknown>, done?: string) {
    setBusy(key);
    const r = await call(body);
    setBusy("");
    say(key, r.ok, r.ok ? (done ?? "") : (r.j.error ?? "That did not work."));
    if (r.ok) await load();
    return r;
  }

  async function save() {
    if (!form) return;
    const r = await act("form", { action: form.id ? "update" : "add", id: form.id, ...form.v }, "Saved.");
    if (r.ok) {
      setForm(null);
      say("form", true, form.id ? "Saved. A changed e-mail or mobile number has to be verified again." : "Contact added. Verify its e-mail and mobile number to make it public.");
    }
  }

  async function mobileStart(p: Poc) {
    setBusy(`m${p.id}`);
    const r = await call({ action: "start_mobile", id: p.id });
    setBusy("");
    if (!r.ok) return say(`m${p.id}`, false, r.j.error ?? "That did not work.");
    if (r.j.enabled === false) return say(`m${p.id}`, false, "WhatsApp verification is not available yet. Ask Bidcore to verify the number by phone instead.");
    setMobile((m) => ({ ...m, [p.id]: { code: String(r.j.code), link: String(r.j.link), expiresAt: String(r.j.expiresAt) } }));
    say(`m${p.id}`, true, "");
    window.open(String(r.j.link), "_blank", "noopener,noreferrer");
  }

  if (failed) return <p className="text-sm text-red-700">Your contacts could not be loaded. Please sign in and try again.</p>;
  if (!s) return <p className="text-sm text-slate-500">Loading...</p>;

  const p0 = s.pocs.find((p) => p.isPrimary);
  const draftNote = s.newCompany && !(p0 && p0.emailVerifiedAt && p0.mobileVerifiedAt);

  return (
    <div className="space-y-4">
      {draftNote && (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          Your company stays a draft until the primary contact&apos;s e-mail and mobile number are both verified. Then you can publish it.
        </p>
      )}
      {s.pocs.length === 0 && <p className="text-sm text-slate-600">{s.newCompany ? "No contact has been added yet. Add the person buyers should reach: they will be your primary contact." : "Your company's existing contact (the e-mail and phone of your account) stays as it is. Add other people here: each one is verified before it is shown."}</p>}

      <ul className="space-y-3">
        {s.pocs.map((p) => {
          const open = mobile[p.id];
          return (
            <li key={p.id} className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900">{p.fullName}</h3>
                <span className="text-sm text-slate-600">{p.designation}</span>
                {p.isPrimary && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Primary contact</span>}
                {p.department && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{p.department}</span>}
                {chip(p.status === "contact_verified", p.status === "contact_verified" ? "Contact Verified" : "Verification Pending")}
              </div>

              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-slate-500">E-mail</p>
                  <p className="break-all text-sm text-slate-900">{p.email || "Not added"}</p>
                  {p.emailVerifiedAt ? (
                    <p className="text-xs font-medium text-emerald-700">Verified</p>
                  ) : (
                    p.email && (
                      <div className="mt-1 space-y-1.5">
                        <p className="text-xs font-medium text-amber-800">Not verified, so hidden from the public</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button type="button" className={btn} disabled={busy === `e${p.id}`} onClick={async () => { const r = await act(`e${p.id}`, { action: "send_email", id: p.id }, `A code was sent to ${p.email}. It works for 5 minutes.`); if (r.ok) setMailSent((x) => [...new Set([...x, p.id])]); }}>
                            {mailSent.includes(p.id) ? "Send a new code" : "Send a code to this e-mail"}
                          </button>
                          {mailSent.includes(p.id) && (
                            <>
                              <input aria-label="E-mail code" className="w-28 rounded-md border border-slate-300 px-2 py-1.5 text-sm" inputMode="numeric" maxLength={8} placeholder="6-digit code" value={codes[p.id] ?? ""} onChange={(e) => setCodes((c) => ({ ...c, [p.id]: e.target.value }))} />
                              <button type="button" className={btn} disabled={busy === `c${p.id}` || !(codes[p.id] ?? "").trim()} onClick={() => act(`c${p.id}`, { action: "confirm_email", id: p.id, code: codes[p.id] }, "E-mail verified.")}>
                                Confirm
                              </button>
                            </>
                          )}
                        </div>
                        {[`e${p.id}`, `c${p.id}`].map((k) => msg[k]?.text && <p key={k} role="status" className={`text-xs font-medium ${msg[k].ok ? "text-emerald-700" : "text-red-700"}`}>{msg[k].text}</p>)}
                      </div>
                    )
                  )}
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500">Mobile</p>
                  <p className="text-sm text-slate-900">{p.mobileShown || "Not added"}</p>
                  {p.mobileVerifiedAt ? (
                    <p className="text-xs font-medium text-emerald-700">Verified</p>
                  ) : (
                    p.mobile && (
                      <div className="mt-1 space-y-1.5">
                        <p className="text-xs font-medium text-amber-800">Not verified, so hidden from the public</p>
                        {open ? (
                          <div className="rounded-md bg-slate-50 p-2 text-xs text-slate-700">
                            <p>
                              Send this message from <b>{p.mobileShown}</b> on WhatsApp. It is checked on its own: nothing is sent back to you.
                            </p>
                            <p className="mt-1 font-mono text-sm font-semibold text-slate-900">Verify my mobile number on Bidcore: {open.code}</p>
                            <p className="mt-1">
                              <a href={open.link} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-accent hover:underline">
                                Open WhatsApp again
                              </a>{" "}
                              · the code works for 5 minutes. This page updates by itself when your message arrives.
                            </p>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {s.whatsapp && (
                              <button type="button" className={primaryBtn + " !py-1 !text-xs"} disabled={busy === `m${p.id}`} onClick={() => mobileStart(p)}>
                                Verify via WhatsApp
                              </button>
                            )}
                            <button type="button" className={btn} disabled={busy === `r${p.id}` || s.manualPending.includes(p.id)} onClick={() => act(`r${p.id}`, { action: "request_manual", id: p.id }, "Bidcore will check this number and mark it verified.")}>
                              {s.manualPending.includes(p.id) ? "Waiting for Bidcore to check" : "Ask Bidcore to verify by phone"}
                            </button>
                          </div>
                        )}
                        {!s.whatsapp && <p className="text-xs text-slate-500">Verification through WhatsApp is not open yet. Bidcore can check the number by phone.</p>}
                        {[`m${p.id}`, `r${p.id}`].map((k) => msg[k]?.text && <p key={k} role="status" className={`text-xs font-medium ${msg[k].ok ? "text-emerald-700" : "text-red-700"}`}>{msg[k].text}</p>)}
                      </div>
                    )
                  )}
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3 text-sm">
                {p.isPrimary ? (
                  <p className="text-xs text-slate-600">
                    Public now: {[p.publicNow.name && "name", p.publicNow.email && "e-mail", p.publicNow.mobile && "mobile"].filter(Boolean).join(", ") || "nothing yet (verification pending)"}. What the main contact shows is set under &quot;Contact details on Bidcore&quot; on My Company.
                  </p>
                ) : (
                  <label className="flex items-start gap-2 text-slate-800">
                    <input type="checkbox" className="mt-1" checked={p.consent} disabled={!p.emailVerifiedAt && !p.mobileVerifiedAt} onChange={(e) => act(`k${p.id}`, { action: "consent", id: p.id, agree: e.target.checked }, e.target.checked ? "This contact is now public." : "This contact is no longer public.")} />
                    <span>
                      I agree that this person&apos;s name and the verified contact details are shown on my company page to signed-in members.
                      <span className="block text-xs text-slate-500">
                        Public now: {[p.publicNow.name && "name", p.publicNow.email && "e-mail", p.publicNow.mobile && "mobile"].filter(Boolean).join(", ") || (p.emailVerifiedAt || p.mobileVerifiedAt ? "nothing until you agree" : "nothing (verification pending)")}
                      </span>
                    </span>
                  </label>
                )}
                {msg[`k${p.id}`]?.text && <p role="status" className={`mt-1 text-xs font-medium ${msg[`k${p.id}`].ok ? "text-emerald-700" : "text-red-700"}`}>{msg[`k${p.id}`].text}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={btn} onClick={() => setForm({ id: p.id, v: { fullName: p.fullName, designation: p.designation, department: p.department ?? "", email: p.email, mobile: p.mobileShown } })}>
                    Edit
                  </button>
                  {!p.isPrimary && (
                    <button type="button" className={btn} onClick={() => confirm(`Delete ${p.fullName}?`) && act(`d${p.id}`, { action: "delete", id: p.id }, "Contact deleted.")}>
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {form ? (
        <div className="rounded-lg border border-slate-300 bg-slate-50 p-5">
          <h3 className="text-sm font-semibold text-slate-900">{form.id ? "Edit contact" : s.pocs.length === 0 && s.newCompany ? "Add the primary contact" : "Add another contact"}</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-slate-700">
              Full name *
              <input className={field} value={form.v.fullName} maxLength={120} onChange={(e) => setForm({ ...form, v: { ...form.v, fullName: e.target.value } })} autoComplete="off" />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Designation *
              <input className={field} value={form.v.designation} maxLength={100} placeholder="e.g. Estimation Manager" onChange={(e) => setForm({ ...form, v: { ...form.v, designation: e.target.value } })} />
            </label>
            <label className="text-xs font-medium text-slate-700">
              E-mail * (Gmail, Outlook, Yahoo or a company address)
              <input className={field} type="email" value={form.v.email} maxLength={120} onChange={(e) => setForm({ ...form, v: { ...form.v, email: e.target.value } })} autoComplete="off" />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Mobile * (10 digits, or with the country code)
              <input className={field} type="tel" value={form.v.mobile} maxLength={30} placeholder="98765 43210" onChange={(e) => setForm({ ...form, v: { ...form.v, mobile: e.target.value } })} autoComplete="off" />
            </label>
            <label className="text-xs font-medium text-slate-700 sm:col-span-2">
              Department (optional)
              <select className={field} value={form.v.department} onChange={(e) => setForm({ ...form, v: { ...form.v, department: e.target.value } })}>
                <option value="">No department</option>
                {s.departments.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-2 text-xs text-slate-600">The e-mail and the mobile number are verified separately. Changing either one later means verifying it again.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className={primaryBtn} disabled={busy === "form"} onClick={save}>
              {busy === "form" ? "Saving..." : "Save contact"}
            </button>
            <button type="button" className={btn} onClick={() => setForm(null)}>
              Cancel
            </button>
            {msg.form && !msg.form.ok && <span role="alert" className="text-sm font-medium text-red-700">{msg.form.text}</span>}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={primaryBtn} onClick={() => setForm({ id: null, v: EMPTY })}>
            {s.pocs.length === 0 && s.newCompany ? "Add the primary contact" : "Add another contact"}
          </button>
          {msg.form?.ok && msg.form.text && <span role="status" className="text-sm font-medium text-emerald-700">{msg.form.text}</span>}
        </div>
      )}
    </div>
  );
}
