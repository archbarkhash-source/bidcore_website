import type { Metadata } from "next";
import PricingMatrix from "@/components/PricingMatrix";

export const metadata: Metadata = {
  title: "BidcoreAI Pricing: Tender Connect, Scale, Scale+ and Sync | Bidcore",
  description:
    "Pricing for BidcoreAI Tender Connect, BidcoreAI Scale (takeoff), BidcoreAI Scale+ (takeoff and cost estimating) and BidcoreAI Sync (the whole lifecycle). Tender Connect is INR 8,999 per year after a 30-day free trial, no credit card required. Scale, Scale+ and Sync start with a 30-day free trial, no credit card required.",
  alternates: { canonical: "/pricing" },
};

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "info@bidcore.in";

// One simple comparison table (PricingMatrix): Tender Connect shows its yearly price (INR 8,999, the one set in lib/subscription-price.ts) after a 30-day free trial, no card, with Start Free Trial. Scale, Scale+ and Sync show no price: Request Free Trial and Request a Demo.
export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-brand-navy sm:text-4xl">Pricing</h1>
        <p className="mt-3 text-xl font-semibold leading-snug text-brand-navy">
          AI-Powered End-to-End Construction Solutions
          <br />
          On One Integrated Platform
        </p>
        <p className="mx-auto mt-3 max-w-xl text-slate-600">
          Every product starts with a 30-day free trial, no credit card required. Tender Connect is INR 8,999 per year after the trial. For Scale, Scale+ and Sync, request a free trial or a demo.
        </p>
      </div>
      <PricingMatrix />
      <p className="mt-6 text-center text-sm text-slate-600">When you buy a licence for Tender Connect or any other software, it is issued to your registered e-mail address.</p>
      <p className="mt-10 text-center text-sm text-slate-600">
        Questions about pricing? Contact us at{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-brand-accent hover:underline">
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </div>
  );
}
