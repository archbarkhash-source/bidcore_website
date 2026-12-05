import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AdminShell, { dangerBtn, goodBtn, smallBtn } from "@/components/marketplace/AdminShell";
import { Field, TrustBadges, inputClass, primaryBtn } from "@/components/marketplace/ui";
import { db } from "@/lib/db";
import { STATES } from "@/lib/data";
import { moderateCompany, saveCompanyAdmin } from "@/lib/marketplace/admin-actions";
import { requireAdmin } from "@/lib/marketplace/auth";
import { BUSINESS_TYPES, COMPANY_STATUS_LABEL, MP } from "@/lib/marketplace/constants";

export const metadata: Metadata = { title: "Company | Marketplace admin", robots: { index: false, follow: false } };

type SP = Record<string, string | string[] | undefined>;
const join = (xs: string[]) => xs.join(", ");

export default async function AdminCompany({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await requireAdmin("/admin/marketplace/companies");
  const { id } = await params;
  const sp = await searchParams;
  const isNew = id === "new";
  const c = isNew ? null : await db.company.findUnique({ where: { id }, include: { state: { select: { name: true } }, _count: { select: { listings: true, enquiries: true } } } });
  if (!isNew && !c) notFound();
  const owner = c?.claimedById ? await db.user.findUnique({ where: { id: c.claimedById }, select: { name: true, email: true } }) : null;
  const history = c ? await db.marketplaceAudit.findMany({ where: { entityType: "company", entityId: c.id }, orderBy: { createdAt: "desc" }, take: 15 }) : [];
  const types = c && !BUSINESS_TYPES.includes(c.type) ? [c.type, ...BUSINESS_TYPES] : BUSINESS_TYPES;
  const ret = `/admin/marketplace/companies/${id}`;

  return (
    <AdminShell active="companies" title={isNew ? "New company" : c!.name} sp={sp}>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <form action={saveCompanyAdmin} className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          {c && <input type="hidden" name="id" value={c.id} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Registered name *"><input name="name" required defaultValue={c?.name} className={inputClass} /></Field>
            <Field label="Display name"><input name="displayName" defaultValue={c?.displayName ?? ""} className={inputClass} /></Field>
            <Field label="Company type *"><select name="type" required defaultValue={c?.type ?? ""} className={inputClass}><option value="" disabled>Choose…</option>{types.map((t) => <option key={t}>{t}</option>)}</select></Field>
            <Field label="State *"><select name="state" required defaultValue={c?.state.name ?? ""} className={inputClass}><option value="" disabled>Choose…</option>{STATES.map((s) => <option key={s.slug}>{s.name}</option>)}</select></Field>
            <Field label="City"><input name="city" defaultValue={c?.cityName ?? ""} className={inputClass} /></Field>
            <Field label="PIN code"><input name="pinCode" defaultValue={c?.pinCode ?? ""} maxLength={6} className={inputClass} /></Field>
            <Field label="Website"><input name="website" defaultValue={c?.website ?? ""} className={inputClass} /></Field>
            <Field label="Company email"><input name="email" defaultValue={c?.email ?? ""} className={inputClass} /></Field>
            <Field label="Phone"><input name="phone" defaultValue={c?.phone ?? ""} className={inputClass} /></Field>
            <Field label="Address"><input name="address" defaultValue={c?.address ?? ""} className={inputClass} /></Field>
            <Field label="CIN"><input name="cin" defaultValue={c?.cin ?? ""} className={inputClass} /></Field>
            <Field label="GSTIN"><input name="gstin" defaultValue={c?.gstin ?? ""} className={inputClass} /></Field>
          </div>
          <Field label="About"><textarea name="about" rows={4} defaultValue={c?.about ?? ""} className={inputClass} /></Field>
          <Field label="Specialisations (comma separated)"><input name="specializations" defaultValue={join(c?.specializations ?? [])} className={inputClass} /></Field>
          <Field label="Capabilities"><input name="capabilities" defaultValue={join(c?.capabilities ?? [])} className={inputClass} /></Field>
          <Field label="Certifications"><input name="certifications" defaultValue={join(c?.certifications ?? [])} className={inputClass} /></Field>
          <Field label="Industries"><input name="industries" defaultValue={join(c?.industries ?? [])} className={inputClass} /></Field>
          <Field label="Areas served"><input name="operatingLocations" defaultValue={join(c?.operatingLocations ?? [])} className={inputClass} /></Field>
          <Field label="Source attribution" hint="Where this record came from (shown on the public profile for non-company-submitted records)."><input name="sourceNote" defaultValue={c?.sourceNote ?? ""} className={inputClass} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="contactPublic" defaultChecked={c?.contactPublic} /> Show contact details publicly</label>
          <button className={primaryBtn}>{isNew ? "Create company" : "Save changes"}</button>
        </form>

        {c && (
          <aside className="space-y-5">
            <section className="rounded-lg border border-slate-200 bg-white p-5 text-sm">
              <h2 className="font-semibold text-slate-900">Status</h2>
              <p className="mt-1">Visibility: <strong>{COMPANY_STATUS_LABEL[c.marketplaceStatus] ?? c.marketplaceStatus}</strong>{!c.active && <span className="text-red-600"> · inactive</span>}</p>
              {c.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- company-supplied logo, shown for review
                <img src={c.logoUrl} alt="Company logo" className="mt-2 h-14 w-14 rounded-md border border-slate-200 bg-white object-contain" />
              )}
              <div className="mt-2"><TrustBadges company={c} /></div>
              <p className="mt-1 text-xs text-slate-500">Email {c.emailVerifiedAt ? "verified" : "not verified"} · phone {c.phoneVerifiedAt ? "verified" : "not verified"}</p>
              <dl className="mt-3 space-y-1 text-slate-600">
                <div>Source: {c.sourceType}{c.sourceNote ? `: ${c.sourceNote}` : ""}</div>
                <div>Manager: {owner ? `${owner.name} (${owner.email})` : "none"}</div>
                <div>{c._count.listings} listings · {c._count.enquiries} enquiries</div>
                {c.verifiedBasis && <div>Verification basis: {c.verifiedBasis}</div>}
                {c.moderationNote && <div>Moderation note: {c.moderationNote}</div>}
              </dl>
              {c.marketplaceSlug && c.marketplaceStatus === "published" && <Link href={`${MP}/companies/${c.marketplaceSlug}`} className="mt-2 inline-block text-brand-accent hover:underline">View public page</Link>}
            </section>

            <form action={moderateCompany} className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 text-sm">
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="return" value={ret} />
              <h2 className="font-semibold text-slate-900">Moderation</h2>
              <input name="note" placeholder="Note / reason / verification basis" className={inputClass} aria-label="Note" />
              <div className="flex flex-wrap gap-2">
                <button name="action" value="publish" className={goodBtn}>Publish</button>
                <button name="action" value="unpublish" className={smallBtn}>Unpublish</button>
                <button name="action" value="reject" className={dangerBtn}>Reject</button>
                <button name="action" value="suspend" className={dangerBtn}>Suspend</button>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <button name="action" value="verify" className={smallBtn}>Mark verified</button>
                <button name="action" value="unverify" className={smallBtn}>Remove verification</button>
                <button name="action" value={c.featured ? "unfeature" : "feature"} className={smallBtn}>{c.featured ? "Remove from featured" : "Feature"}</button>
              </div>
              <div className="border-t border-slate-100 pt-3">
                {c.active ? <button name="action" value="deactivate" className={dangerBtn}>Deactivate (hide everywhere)</button> : <button name="action" value="activate" className={smallBtn}>Reactivate</button>}
              </div>
              <p className="text-xs text-slate-500">“Verified” needs a recorded basis, so only mark it after reviewing evidence. Claiming and verifying are separate.</p>
            </form>

            <section className="rounded-lg border border-slate-200 bg-white p-5 text-sm">
              <h2 className="font-semibold text-slate-900">History</h2>
              <ul className="mt-2 space-y-1.5 text-slate-600">
                {history.length === 0 && <li className="text-slate-400">No recorded changes.</li>}
                {history.map((h) => <li key={h.id}><span className="text-xs text-slate-400">{h.createdAt.toLocaleDateString("en-GB")}</span> {h.action}{h.actorEmail ? ` · ${h.actorEmail}` : ""}</li>)}
              </ul>
            </section>
          </aside>
        )}
      </div>
    </AdminShell>
  );
}
