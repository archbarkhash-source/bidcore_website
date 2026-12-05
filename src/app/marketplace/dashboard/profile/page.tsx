import type { Metadata } from "next";
import Link from "next/link";
import DashboardShell, { Notice } from "@/components/marketplace/DashboardNav";
import FileUpload from "@/components/marketplace/FileUpload";
import { Field, inputClass, primaryBtn } from "@/components/marketplace/ui";
import { loadDashboard } from "@/lib/marketplace/dashboard";
import { saveProfile } from "@/lib/marketplace/actions";
import { sendCompanyPhoneCode, verifyCompanyPhoneCode } from "@/lib/marketplace/verify-actions";
import { toIndianMobile } from "@/lib/marketplace/identity";
import { db } from "@/lib/db";
import { BUSINESS_TYPES, MP } from "@/lib/marketplace/constants";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Company profile | Bidcore", robots: { index: false, follow: false } };

type SP = Record<string, string | string[] | undefined>;
const join = (xs: string[]) => xs.join(", ");

export default async function ProfilePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { companies, company: c } = await loadDashboard(sp, `${MP}/dashboard/profile`);
  if (!c) redirect(`${MP}/dashboard`);
  const pending = await db.phoneVerification.findUnique({ where: { companyId: c.id }, select: { phone: true } }).catch(() => null);
  const mobile91 = toIndianMobile(c.phone);
  const phoneVerified = !!c.phoneVerifiedAt && !!mobile91 && c.phoneVerifiedNumber === mobile91;
  const vError = typeof sp.vError === "string" ? sp.vError : "";
  const types = BUSINESS_TYPES.includes(c.type) ? BUSINESS_TYPES : [c.type, ...BUSINESS_TYPES];

  return (
    <DashboardShell active="profile" company={c} companies={companies}>
      <Notice sp={sp} />
      <section id="contact-verification" className="mb-8 max-w-3xl rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-slate-900">Verified contact details</h2>
        <p className="mt-1 text-sm text-slate-600">Your phone and email are shown on your public profile only after they are verified. Verification is never set automatically.</p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Company email {c.email ? `(${c.email})` : ""}</dt>
            <dd className={c.emailVerifiedAt ? "font-medium text-emerald-700" : "text-slate-700"}>
              {c.emailVerifiedAt ? "Verified" : "Not verified. Sign in with an email address on your company's website domain and claim the profile to verify it."}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Company phone {c.phone ? `(${c.phone})` : ""}</dt>
            <dd className={phoneVerified ? "font-medium text-emerald-700" : "text-slate-700"}>{phoneVerified ? "Verified" : c.phone ? "Not verified" : "Add a phone number in the form below, save, then verify it here."}</dd>
          </div>
        </dl>
        {vError && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{vError}</p>}
        {sp.vDone && <p role="status" className="mt-3 text-sm font-medium text-emerald-700">Phone number verified.</p>}
        {!phoneVerified && c.phone && (
          <div className="mt-4 space-y-3">
            <form action={sendCompanyPhoneCode}>
              <input type="hidden" name="companyId" value={c.id} />
              <button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium hover:border-slate-500">{pending || sp.vSent ? "Send a new code by SMS" : "Send a code by SMS"}</button>
              <span className="ml-3 text-xs text-slate-500">Indian mobile numbers only. The code is sent to the number saved on your profile.</span>
            </form>
            {(pending || sp.vSent) && (
              <form action={verifyCompanyPhoneCode} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="companyId" value={c.id} />
                <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="6-digit code" aria-label="SMS code" className={`${inputClass} w-40`} />
                <button className={primaryBtn}>Verify phone</button>
              </form>
            )}
          </div>
        )}
      </section>

      <form action={saveProfile} className="max-w-3xl space-y-8">
        <input type="hidden" name="companyId" value={c.id} />

        <fieldset className="space-y-4">
          <legend className="text-lg font-semibold text-slate-900">Company details</legend>
          <p className="text-sm text-slate-500">Registered name: <span className="text-slate-800">{c.name}</span> (changed by Bidcore support only). Everything below is optional unless marked.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Display name" hint="How you want the company shown, if different from the registered name."><input name="displayName" defaultValue={c.displayName ?? ""} maxLength={200} className={inputClass} /></Field>
            <Field label="Company type *"><select name="type" defaultValue={c.type} className={inputClass}>{types.map((t) => <option key={t}>{t}</option>)}</select></Field>
            <FileUpload name="logoUrl" companyId={c.id} purpose="logo" defaultValue={c.logoUrl} label="Company logo" />
            <Field label="Year founded"><input name="founded" inputMode="numeric" defaultValue={c.founded ?? ""} maxLength={4} className={inputClass} /></Field>
            <Field label="Company size"><input name="sizeRange" defaultValue={c.sizeRange ?? ""} placeholder="e.g. 51-200 employees" className={inputClass} /></Field>
            <Field label="GSTIN"><input name="gstin" defaultValue={c.gstin ?? ""} maxLength={15} className={inputClass} /></Field>
          </div>
          <Field label="About the company"><textarea name="about" rows={5} maxLength={4000} defaultValue={c.about ?? ""} className={inputClass} /></Field>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="text-lg font-semibold text-slate-900">Contact and location</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Website"><input name="website" defaultValue={c.website ?? ""} className={inputClass} /></Field>
            <Field label="Public company email"><input name="email" type="email" defaultValue={c.email ?? ""} className={inputClass} /></Field>
            <Field label="Company phone"><input name="phone" defaultValue={c.phone ?? ""} className={inputClass} /></Field>
            <Field label="City"><input name="city" defaultValue={c.cityName ?? ""} className={inputClass} /></Field>
            <Field label="Address"><input name="address" defaultValue={c.address ?? ""} maxLength={400} className={inputClass} /></Field>
            <Field label="PIN code"><input name="pinCode" defaultValue={c.pinCode ?? ""} maxLength={6} inputMode="numeric" className={inputClass} /></Field>
          </div>
          <label className="flex items-start gap-2 text-sm text-slate-700">
            <input type="checkbox" name="contactPublic" defaultChecked={c.contactPublic} className="mt-1" />
            <span>Show phone, email and address to everyone. If unchecked, only signed-in Bidcore members see them. Enquiries always reach you either way.</span>
          </label>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="text-lg font-semibold text-slate-900">Capabilities</legend>
          <p className="text-sm text-slate-500">Separate items with commas.</p>
          <Field label="Specialisations"><input name="specializations" defaultValue={join(c.specializations)} className={inputClass} /></Field>
          <Field label="Capabilities and equipment"><input name="capabilities" defaultValue={join(c.capabilities)} placeholder="e.g. Precast yard, 24x7 dispatch, NABL lab" className={inputClass} /></Field>
          <Field label="Certifications and credentials"><input name="certifications" defaultValue={join(c.certifications)} placeholder="e.g. ISO 9001, BIS licence" className={inputClass} /></Field>
          <Field label="Industries"><input name="industries" defaultValue={join(c.industries)} placeholder="e.g. Roads, Water, Power" className={inputClass} /></Field>
          <Field label="Areas served"><input name="operatingLocations" defaultValue={join(c.operatingLocations)} placeholder="e.g. Tamil Nadu, Karnataka, Pan-India" className={inputClass} /></Field>
          <Field label="Project experience"><textarea name="projectExperience" rows={4} maxLength={4000} defaultValue={c.projectExperience ?? ""} className={inputClass} /></Field>
        </fieldset>

        <div className="flex items-center gap-3">
          <button className={primaryBtn}>Save profile</button>
          <Link href={`${MP}/dashboard?company=${c.id}`} className="text-sm text-slate-500 hover:text-slate-800">Cancel</Link>
        </div>
      </form>
    </DashboardShell>
  );
}
