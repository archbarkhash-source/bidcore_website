import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Tender Connect on the web: coming soon", robots: { index: false, follow: false } };

// Shown in place of the web workspace while WEB_APP_OPEN is off (see src/lib/app-host.ts). No launch date is announced. The desktop programs are paused (DESKTOP_PAUSED in lib/software.ts).
export default function WebAppComingSoon() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">Coming soon</p>
      <h1 className="mt-3 text-3xl font-bold text-brand-navy">Tender Connect on the web is coming soon</h1>
      <p className="mt-4 text-slate-600">We are building it. Until it opens, you can browse public tenders, search for contractors and list your business on Bidcore.in, all free. Invited contractors can still open their invitation links and quote online.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/products/tender-connect" className="rounded-md bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">About Tender Connect</Link>
        <Link href="/tenders" className="rounded-md border border-slate-300 px-5 py-2.5 text-sm font-semibold text-brand-navy hover:border-slate-400">Explore tenders</Link>
      </div>
    </div>
  );
}
