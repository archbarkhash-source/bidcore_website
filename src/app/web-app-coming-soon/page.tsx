import type { Metadata } from "next";
import Link from "next/link";
import { TENDER_CONNECT_DEMO } from "@/lib/app-links";

export const metadata: Metadata = { title: "Tender Connect on the web: coming soon", robots: { index: false, follow: false } };

// Shown in place of the web workspace while WEB_APP_OPEN is off (see src/lib/app-host.ts).
export default function WebAppComingSoon() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">Coming soon</p>
      <h1 className="mt-3 text-3xl font-bold text-brand-navy">Tender Connect on the web is coming soon</h1>
      <p className="mt-4 text-slate-600">We are finishing the web version. Until it opens, Tender Connect is available as Windows software, and invited contractors can still open their invitation links and quote online.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/products/tender-connect" className="rounded-md bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">Tender Connect for Windows</Link>
        <Link href={TENDER_CONNECT_DEMO} className="rounded-md border border-slate-300 px-5 py-2.5 text-sm font-semibold text-brand-navy hover:border-slate-400">Request a demo</Link>
      </div>
      <p className="mt-6 text-sm text-slate-500">
        Already use the Windows program?{" "}
        <Link href="/connect-program" className="font-medium text-brand-accent hover:underline">Connect it to your Bidcore.in account</Link>
      </p>
    </div>
  );
}
