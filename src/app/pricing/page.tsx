import type { Metadata } from "next";
import PricingMatrix from "@/components/PricingMatrix";

export const metadata: Metadata = {
  title: "BidcoreAI Pricing: Scale, Scale+ and Sync | Bidcore",
  description:
    "Plans for BidcoreAI Scale (takeoff), BidcoreAI Scale+ (takeoff and cost estimating) and BidcoreAI Sync (the whole lifecycle). Scale, Scale+ and Sync start with a 30-day free trial, no credit card required. Tender Connect, the web-based tendering platform, is coming soon.",
  alternates: { canonical: "/pricing" },
};

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "info@bidcore.in";

// One simple comparison table (PricingMatrix). Tender Connect is the upcoming web platform and shows "Coming soon", with no price (the desktop licence and the INR 8,999 yearly price are paused). Scale, Scale+ and Sync show no price: Request Free Trial and Request a Demo.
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
          Browsing tenders, searching for contractors and listing your business are free. Tender Connect, our web-based tendering platform, is coming soon. For Scale, Scale+ and Sync, request a free trial or a demo.
        </p>
      </div>
      <PricingMatrix />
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
