"use client";

import { useCallback, useEffect, useState } from "react";

// The contact persons of one company, for the admin. Contacts the admin enters need no code: they are marked Admin Created, never Contact Verified, and every change is recorded. A member's
// own contacts are shown here with their verification status but are changed by the member. Talks only to /api/admin/pocs.
interface Poc {
  id: number;
  fullName: string;
  designation: string;
  department: string | null;
  email: string;
  mobileShown: string;
  mobile: string;
  origin: "admin" | "user";
  isPrimary: boolean;
  status: "admin_created" | "verification_pending" | "contact_verified";
  emailVerifiedAt: string | null;
  mobileVerifiedAt: string | null;
  emailMethod: string | null;
  mobileMethod: string | null;
  visible: boolean;
}
const DEPARTMENTS = ["Management", "Business Development", "Tendering", "Estimation", "Procurement", "Contracts", "Engineering", "Project Management", "Finance and Accounts", "Sales", "Human Resources", "Other"];
const LABEL = { admin_created: "Admin Created", verification_pending: "Verification Pending", contact_verified: "Contact Verified" };
const field = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const EMPTY = { fullName: "", designation: "", department: "", email: "", mobile: "", visible: true };

export default function AdminPocs({ companyId, onClose }: { companyId: number; onClose: () => void }) {
  const [d, setD] = useState<{ company: { name: string; memberOwned: boolean }; pocs: Poc[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [form, setForm] = useState<{ id: number | null; v: typeof EMPTY } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      fetch(`/api/admin/pocs?company=${companyId}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((j) => {
          setD(j);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [companyId],
  );
  useEffect(() => {
    // fetched when the panel opens
    void load();
  }, [load]);

  async function post(body: Record<string, unknown>, done: string): Promise<boolean> {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/pocs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ company: companyId, ...body }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      setMsg(r.ok ? { ok: true, text: done } : { ok: false, text: j.error ?? "That did not work." });
      if (r.ok) await load();
      return r.ok;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 w-full rounded-lg border border-slate-300 bg-slate-50 p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-slate-900">Contact persons{d ? `: ${d.company.name}` : ""}</p>
        <button type="button" className={btn} onClick={onClose}>
          Close
        </button>
      </div>
      {failed && <p className="mt-2 text-sm text-red-700">The contacts could not be loaded.</p>}
      {!d && !failed && <p className="mt-2 text-sm text-slate-500">Loading...</p>}
      {d && (
        <>
          <p className="mt-1 text-xs text-slate-500">{d.company.memberOwned ? "This company belongs to a member. Its contacts are theirs: you can see their verification status here." : "Added by Bidcore: no code is asked for. These contacts are marked Admin Created and are not Contact Verified."}</p>
          {d.pocs.length === 0 && <p className="mt-2 text-sm text-slate-600">No additional contact person is stored yet.</p>}
          <ul className="mt-3 space-y-2">
            {d.pocs.map((p) => (
              <li key={p.id} className="rounded-md border border-slate-200 bg-white p-3 text-sm">
                <p className="flex flex-wrap items-center gap-2 text-slate-900">
                  <span className="font-medium">{p.fullName}</span>
                  <span className="text-slate-600">{p.designation}</span>
                  {p.department && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{p.department}</span>}
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${p.status === "contact_verified" ? "bg-emerald-50 text-emerald-700" : p.status === "admin_created" ? "bg-sky-50 text-sky-800" : "bg-amber-50 text-amber-800"}`}>{LABEL[p.status]}</span>
                  {!p.visible && <span className="text-xs text-slate-500">hidden</span>}
                </p>
                <p className="break-all text-xs text-slate-600">
                  {p.email || "no e-mail"}
                  {p.origin === "user" && p.email ? (p.emailVerifiedAt ? ` (verified: ${p.emailMethod})` : " (not verified)") : ""} · {p.mobileShown || "no mobile"}
                  {p.origin === "user" && p.mobile ? (p.mobileVerifiedAt ? ` (verified: ${p.mobileMethod})` : " (not verified)") : ""}
                </p>
                {p.origin === "admin" && (
                  <div className="mt-2 flex gap-2">
                    <button type="button" className={btn} onClick={() => setForm({ id: p.id, v: { fullName: p.fullName, designation: p.designation, department: p.department ?? "", email: p.email, mobile: p.mobileShown, visible: p.visible } })}>
                      Edit
                    </button>
                    <button type="button" className={btn} disabled={busy} onClick={() => confirm(`Delete ${p.fullName}?`) && post({ action: "delete", id: p.id }, "Contact deleted.")}>
                      Delete
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {!d.company.memberOwned &&
            (form ? (
              <div className="mt-3 space-y-2 rounded-md border border-slate-300 bg-white p-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="text-xs font-medium text-slate-700">Full name *<input className={field} value={form.v.fullName} maxLength={120} onChange={(e) => setForm({ ...form, v: { ...form.v, fullName: e.target.value } })} /></label>
                  <label className="text-xs font-medium text-slate-700">Designation<input className={field} value={form.v.designation} maxLength={100} onChange={(e) => setForm({ ...form, v: { ...form.v, designation: e.target.value } })} /></label>
                  <label className="text-xs font-medium text-slate-700">E-mail<input className={field} type="email" value={form.v.email} maxLength={120} onChange={(e) => setForm({ ...form, v: { ...form.v, email: e.target.value } })} /></label>
                  <label className="text-xs font-medium text-slate-700">Mobile<input className={field} value={form.v.mobile} maxLength={30} onChange={(e) => setForm({ ...form, v: { ...form.v, mobile: e.target.value } })} /></label>
                  <label className="text-xs font-medium text-slate-700">Department (optional)
                    <select className={field} value={form.v.department} onChange={(e) => setForm({ ...form, v: { ...form.v, department: e.target.value } })}>
                      <option value="">No department</option>
                      {DEPARTMENTS.map((x) => (<option key={x}>{x}</option>))}
                    </select>
                  </label>
                  <label className="flex items-center gap-2 pt-5 text-xs font-medium text-slate-700"><input type="checkbox" checked={form.v.visible} onChange={(e) => setForm({ ...form, v: { ...form.v, visible: e.target.checked } })} /> Show on the company page</label>
                </div>
                <div className="flex gap-2">
                  <button type="button" className={btn + " border-emerald-500 text-emerald-800"} disabled={busy || form.v.fullName.trim().length < 2} onClick={async () => { if (await post({ action: "save", id: form.id, ...form.v }, "Saved and recorded.")) setForm(null); }}>
                    Save contact
                  </button>
                  <button type="button" className={btn} onClick={() => setForm(null)}>Cancel</button>
                </div>
              </div>
            ) : (
              <button type="button" className={btn + " mt-3"} onClick={() => setForm({ id: null, v: EMPTY })}>
                Add a contact person
              </button>
            ))}
          {msg && <p role="status" className={`mt-2 text-sm font-medium ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.text}</p>}
        </>
      )}
    </div>
  );
}
