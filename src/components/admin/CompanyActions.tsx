"use client";

import Link from "next/link";
import { useState } from "react";
import MailHistory from "@/components/admin/MailHistory";
import AdminPocs from "@/components/admin/AdminPocs";

// The buttons the admin has on every company profile, on every admin screen: View profile, Edit, Logo & products (green when both are done), Hide / Show, Delete, Verify and
// Remove from tenders. On a member's own company the admin can view, edit, change its logo and products, verify it and keep it off tenders; hiding and deleting stay with the
// companies the admin added. Talks only to /api/admin/companies.
export interface ActionCompany {
  id: number;
  slug: string;
  name: string;
  listed: boolean;
  member: boolean;
  verified: boolean;
  tender_hidden: boolean;
  verified_note?: string | null;
  logo?: boolean; // a logo is uploaded (undefined = not known on this screen)
  products?: number; // products and services listed (undefined = not known)
}

const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const green = "rounded-md border border-emerald-500 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50";
const amber = "rounded-md border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50";

export default function CompanyActions({
  c,
  onChanged,
  onEdit,
  onProducts,
  onMessage,
  showVerify = true,
}: {
  c: ActionCompany;
  onChanged?: () => void;
  /** Where Edit and Logo & products open: given, they open in place (the Companies screen); otherwise they go to the Companies screen with this company open. */
  onEdit?: () => void;
  onProducts?: () => void;
  onMessage?: (m: { ok: boolean; text: string }) => void;
  showVerify?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [verifying, setVerifying] = useState<string | null>(null); // the note, while the admin is giving the badge
  const [local, setLocal] = useState<{ ok: boolean; text: string } | null>(null);
  const [history, setHistory] = useState(false);
  const [contacts, setContacts] = useState(false);

  async function send(body: Record<string, unknown>, done: string): Promise<boolean> {
    setBusy(true);
    setLocal(null);
    try {
      const r = await fetch("/api/admin/companies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: c.id, ...body }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      const m = r.ok ? { ok: true, text: done } : { ok: false, text: j.error ?? "That did not work." };
      (onMessage ?? setLocal)(m);
      if (r.ok) onChanged?.();
      return r.ok;
    } catch {
      (onMessage ?? setLocal)({ ok: false, text: "That did not work. Check your connection and try again." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const hasLogo = c.logo === true;
  const hasProducts = (c.products ?? 0) > 0;
  const productsClass = hasLogo && hasProducts ? green : hasLogo || hasProducts ? amber : btn;
  const productsHint = c.logo === undefined ? undefined : `Logo: ${hasLogo ? "added" : "not yet"} · Products and services: ${hasProducts ? c.products : "none yet"}`;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1.5">
        {c.listed ? (
          <Link className={btn} href={`/contractor/${c.slug}`} target="_blank">
            View profile
          </Link>
        ) : (
          <span className={btn + " cursor-not-allowed opacity-50"} title="Hidden companies have no public page. Show it first.">
            View profile
          </span>
        )}
        {onEdit ? (
          <button className={btn} disabled={busy} onClick={onEdit}>Edit</button>
        ) : (
          <Link className={btn} href={`/admin/companies?edit=${c.id}`}>Edit</Link>
        )}
        {onProducts ? (
          <button className={productsClass} title={productsHint} disabled={busy} onClick={onProducts}>
            {hasLogo && hasProducts ? "✓ " : ""}Logo &amp; products
          </button>
        ) : (
          <Link className={productsClass} title={productsHint} href={`/admin/companies?profile=${c.id}`}>
            {hasLogo && hasProducts ? "✓ " : ""}Logo &amp; products
          </Link>
        )}
        {!c.member && (
          <button className={btn} disabled={busy} onClick={() => send({ action: c.listed ? "hide" : "show" }, c.listed ? "Hidden from the directory." : "Shown in the directory.")}>
            {c.listed ? "Hide" : "Show"}
          </button>
        )}
        {!c.member &&
          (confirmDelete ? (
            <>
              <button
                className={btn + " border-red-400 text-red-700"}
                disabled={busy}
                title="Deletes this company, its logo, products and enquiries completely. The change log keeps what the company record said."
                onClick={() => {
                  setConfirmDelete(false);
                  void send({ action: "delete" }, "Company deleted completely.");
                }}
              >
                Confirm delete
              </button>
              <button className={btn} onClick={() => setConfirmDelete(false)}>Cancel</button>
            </>
          ) : (
            <button className={btn} disabled={busy} onClick={() => setConfirmDelete(true)}>Delete</button>
          ))}
        {showVerify &&
          (c.verified ? (
            <button className={btn} disabled={busy} onClick={() => send({ action: "unverify" }, "The Verified badge was removed.")}>Remove verified badge</button>
          ) : verifying === null ? (
            <button className={btn} disabled={busy} onClick={() => setVerifying("")}>Verify</button>
          ) : (
            <div className="flex w-64 flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                How did you check this company?
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700"
                  autoFocus
                  value={verifying}
                  onChange={(e) => setVerifying(e.target.value)}
                  placeholder="GSTIN, website and phone checked"
                  maxLength={300}
                />
              </label>
              <div className="flex gap-1.5">
                <button
                  className={btn + " border-emerald-500 text-emerald-800"}
                  disabled={busy || verifying.trim().length < 3}
                  onClick={async () => {
                    if (await send({ action: "verify", note: verifying }, "The company now shows the Verified badge.")) setVerifying(null);
                  }}
                >
                  Give verified badge
                </button>
                <button className={btn} onClick={() => setVerifying(null)}>Cancel</button>
              </div>
            </div>
          ))}
        <button className={btn} disabled={busy} onClick={() => send({ action: c.tender_hidden ? "tender_on" : "tender_off" }, c.tender_hidden ? "Its contact shows on its tenders again." : "Its contact no longer shows on tenders.")}>
          {c.tender_hidden ? "Allow on tenders" : "Remove from tenders"}
        </button>
        <button className={btn} aria-expanded={history} onClick={() => setHistory((v) => !v)} title="Every e-mail sent to this company and every outreach noted for it">
          Outreach history
        </button>
        <button className={btn} aria-expanded={contacts} onClick={() => setContacts((v) => !v)} title="The contact persons of this company: add them, or see how a member's are verified">
          Contact persons
        </button>
      </div>
      {contacts && <AdminPocs companyId={c.id} onClose={() => setContacts(false)} />}
      {history && <MailHistory id={c.id} onClose={() => setHistory(false)} />}
      {local && (
        <p role="status" className={`text-xs ${local.ok ? "text-emerald-700" : "text-red-700"}`}>
          {local.text}
        </p>
      )}
    </div>
  );
}
