"use client";

import Link from "next/link";
import { useState } from "react";
import CompanyProfileEditor, { type ProfilePart } from "@/components/CompanyProfileEditor";
import ProfileStepNav from "@/components/ProfileStepNav";
import { PROFILE_STEPS, type ProfileStepKey } from "@/lib/profile-steps";

// My Company's profile, one step at a time like the admin's company screen: Basic details, About Us, Projects, Business, Services, Areas, Credentials, Reviews.
// Each step saves by itself, so a member can stop after any step and come back; Back and Next move along.
export default function MyProfileSteps({ initial, companyName, rows, slug }: { initial: ProfileStepKey; companyName: string; rows: [string, string][]; slug: string | null }) {
  const [step, setStep] = useState<ProfileStepKey>(initial);
  const at = PROFILE_STEPS.findIndex((s) => s.key === step);
  const prev = PROFILE_STEPS[at - 1];
  const next = PROFILE_STEPS[at + 1];
  const go = (key: ProfileStepKey) => {
    setStep(key);
    window.history.replaceState(null, "", `?step=${key}`);
    document.getElementById("profile-steps")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section id="profile-steps" className="mt-4 scroll-mt-4 rounded-lg border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-brand-navy">Complete your company profile</h2>
      <p className="mt-1 text-sm text-slate-600">Go through the steps in order, or open any of them. Each step saves by itself. What you add shows to everyone on your company page and helps people find you.</p>
      <div className="mt-4">
        <ProfileStepNav current={step} onSelect={go} />
      </div>

      <div className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Step {at + 1} of {PROFILE_STEPS.length}
        </p>
        <h3 className="mt-0.5 text-base font-semibold text-slate-900">{PROFILE_STEPS[at].label}</h3>
        <p className="mt-1 text-sm text-slate-600">{PROFILE_STEPS[at].help}</p>

        <div className="mt-4">
          {step === "basic" && (
            <div className="space-y-6">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">{companyName}</p>
                {rows.length > 0 && (
                  <dl className="mt-3 space-y-2 text-sm">
                    {rows.map(([label, value]) => (
                      <div key={label} className="sm:flex sm:gap-4">
                        <dt className="shrink-0 text-slate-500 sm:w-32">{label}</dt>
                        <dd className="break-words text-slate-800">{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <Link href="/add-company" className="mt-4 inline-block rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:border-brand-navy hover:text-brand-navy">
                  Edit name, type, location and contact
                </Link>
              </div>
              <CompanyProfileEditor endpoint="/api/company-profile" part="basic" />
            </div>
          )}
          {step !== "basic" && step !== "reviews" && <CompanyProfileEditor key={step} endpoint="/api/company-profile" part={step as ProfilePart} />}
          {step === "reviews" && (
            <div className="text-sm text-slate-700">
              {slug ? (
                <>
                  <p>Signed-in members can rate your company from 1 to 5 stars and add a comment. A review shows at once on your company page. Bidcore can hide one that is abusive or not genuine.</p>
                  <Link href={`/contractor/${slug}#reviews`} className="mt-3 inline-block font-semibold text-brand-accent hover:underline">
                    See the reviews on my company page
                  </Link>
                </>
              ) : (
                <p>Reviews open once your company is shown on Bidcore.in. Turn on <b>Show my company</b> (Profile completion, above) to be listed.</p>
              )}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
          {prev ? (
            <button type="button" onClick={() => go(prev.key)} className="rounded-full border border-slate-300 px-5 py-2 text-sm font-semibold text-slate-700 hover:border-brand-navy hover:text-brand-navy">
              ‹ Back: {prev.label}
            </button>
          ) : (
            <span />
          )}
          {next ? (
            <button type="button" onClick={() => go(next.key)} className="rounded-full bg-brand-accent px-5 py-2 text-sm font-semibold text-white hover:bg-brand-accent-light">
              Next: {next.label} ›
            </button>
          ) : (
            slug && (
              <Link href={`/contractor/${slug}`} className="rounded-full bg-brand-accent px-5 py-2 text-sm font-semibold text-white hover:bg-brand-accent-light">
                Finish: view my company page
              </Link>
            )
          )}
        </div>
      </div>
    </section>
  );
}
