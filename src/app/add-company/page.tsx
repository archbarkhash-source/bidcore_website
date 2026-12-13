import type { Metadata } from "next";
import AddCompanyForm from "@/components/AddCompanyForm";
import ProfileStepNav from "@/components/ProfileStepNav";
import ProfileTips from "@/components/ProfileTips";

export const metadata: Metadata = {
  title: "List your company | Bidcore",
  description: "List your company on Bidcore so contractors can find you.",
  robots: { index: false, follow: true },
};

export default async function AddCompanyPage({ searchParams }: { searchParams: Promise<{ continue?: string }> }) {
  const { continue: rawContinue } = await searchParams;
  // where to go after saving (for example back to the Tender Connect free trial); only a page of this site
  const continueTo = rawContinue?.startsWith("/") && !rawContinue.startsWith("//") ? rawContinue : undefined;
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">List your company</h1>
      <p className="mt-2 text-slate-600">Contractors, builders, subcontractors, vendors and suppliers: list your company so contractors can find you.</p>
      <div className="mt-6">
        <ProfileStepNav current="basic" />
        <p className="mt-3 text-sm text-slate-600">
          <b>Step 1 of 8: Basic details.</b> Fill these in and save. Then you add the rest of your profile one step at a time: About Us, Projects, Business, Services, Areas and Credentials. You can stop after any step and come back.
        </p>
      </div>
      <div className="mt-6">
        <ProfileTips />
        <AddCompanyForm continueTo={continueTo} />
      </div>
    </div>
  );
}
