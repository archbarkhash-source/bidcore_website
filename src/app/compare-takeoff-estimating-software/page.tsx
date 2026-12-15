import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import JsonLd, { breadcrumbLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/bidcore-api";
import { productLogo } from "@/lib/product-logos";
import {
  COMPARE_AS_OF,
  COMPARE_COLS,
  COMPARE_FAQ,
  COMPARE_FOOTNOTE,
  COMPARE_NOTE,
  COMPARE_POINTS,
  COMPARE_POSITION,
  COMPARE_ROWS,
} from "@/lib/compare-data";

const TITLE = "Compare Takeoff and Estimating Software | BidcoreAI Scale and Scale+";
const DESCRIPTION =
  "Compare BidcoreAI Scale and Scale+ with Trimble Accubid, RIB CostX, Bluebeam Revu, PlanSwift and On-Screen Takeoff: AI Auto Detection, assemblies, cost estimating and costing standards for the United States and India. 30-day free trial, no credit card.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/compare-takeoff-estimating-software" },
};

const BUTTON = "inline-flex items-center justify-center gap-2 rounded-md px-6 py-3 text-sm font-semibold transition";
const PRIMARY = `${BUTTON} bg-orange-500 text-white hover:bg-orange-400`;
const GHOST = `${BUTTON} border border-slate-300 bg-white text-brand-navy hover:bg-slate-50`;
const H2 = "text-balance text-2xl font-bold tracking-tight text-brand-navy sm:text-3xl";

function Cell({ v, us }: { v: string; us: boolean }) {
  const bg = us ? "bg-orange-50/70" : "";
  if (v === "y" || v.startsWith("y|")) {
    return (
      <td className={`px-3 py-3 text-center ${bg}`}>
        <Check aria-label="Yes" className="mx-auto h-5 w-5 text-green-700" strokeWidth={3} />
        {v.startsWith("y|") && <span className="mt-0.5 block text-[11px] font-bold text-green-700">{v.slice(2)}</span>}
      </td>
    );
  }
  if (v === "y*") {
    return (
      <td className={`px-3 py-3 text-center ${bg}`}>
        <Check aria-label="Yes, subject to verification" className="mx-auto h-5 w-5 text-green-700" strokeWidth={3} />
        <span className="mt-0.5 block text-[11px] font-bold text-green-700">*</span>
      </td>
    );
  }
  if (v === "n") return <td className={`px-3 py-3 text-center text-slate-300 ${bg}`}><span aria-label="Not included">&ndash;</span></td>;
  return <td className={`px-3 py-3 text-center text-xs ${v === "Planned" ? "font-bold text-orange-700" : us ? "font-bold text-brand-navy" : "text-slate-600"} ${bg}`}>{v}</td>;
}

export default function ComparePage() {
  const url = `${SITE_URL}/compare-takeoff-estimating-software`;
  return (
    <div className="bg-white">
      <JsonLd
        data={[
          { "@context": "https://schema.org", "@type": "WebPage", name: TITLE, url, description: DESCRIPTION },
          breadcrumbLd(SITE_URL, [
            { name: "Home", path: "/" },
            { name: "Products", path: "/products" },
            { name: "Compare takeoff and estimating software", path: "/compare-takeoff-estimating-software" },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: COMPARE_FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
          },
        ]}
      />

      <section className="bg-brand-navy py-14 text-white sm:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <div className="mb-4 flex items-center gap-3">
              {(["scale", "scale-plus"] as const).map((k) => {
                const logo = productLogo(k);
                return logo ? <Image key={k} src={logo} alt={k === "scale" ? "BidcoreAI Scale" : "BidcoreAI Scale+"} width={56} height={56} className="rounded-xl" /> : null;
              })}
            </div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-400">Compare takeoff and estimating software</p>
            <h1 className="mt-3 text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">
              Smarter Takeoff. Faster Estimating. <span className="text-orange-400">Greater Value.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-300">
              BidcoreAI Scale and Scale+ bring together precision measurement, AI Auto Detection, project-wide AI Run and simplified assembly creation in powerful desktop software.
            </p>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-300">
              Designed to reduce takeoff time by up to 70% compared to conventional manual takeoff workflows.* Scale+ extends these capabilities with integrated cost estimating, custom cost assemblies and country-specific costing standards.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/request-demo?product=Scale" className={PRIMARY}>Request a Demo</Link>
              <a href="#table" className={`${BUTTON} border border-white/40 text-white hover:bg-white/10`}>See the comparison</a>
            </div>
            <p className="mt-4 text-sm text-slate-300"><strong className="text-white">30-day free trial.</strong> No credit card required.</p>
          </div>
          <div aria-hidden className="rounded-2xl border border-white/10 bg-white p-5 text-brand-navy shadow-2xl">
            <div className="mb-3 flex justify-between text-[10px] font-extrabold uppercase tracking-widest text-slate-400"><span>Cost estimate</span><span>Cost share</span></div>
            {[["Concrete", 62], ["Finishes", 41], ["Electrical", 78], ["Earthwork", 55]].map(([n, w]) => (
              <div key={n as string} className="grid grid-cols-[1fr_40%] items-center gap-4 border-t border-slate-100 py-2.5 text-sm font-semibold">
                <span>{n}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-gradient-to-r from-orange-600 to-amber-400" style={{ width: `${w}%` }} /></span>
              </div>
            ))}
            <p className="mt-3 text-right text-[10px] font-bold uppercase tracking-widest text-slate-400">Illustration</p>
          </div>
        </div>
      </section>

      <section id="table" className="scroll-mt-28 bg-[#F6F7F9] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className={H2}>Powerful Software. Simplified Workflows.</h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-600">
              Compare BidcoreAI Scale and Scale+ with leading construction takeoff and estimating software. Discover an easier way to perform quantity takeoff, build reusable assemblies and prepare detailed cost estimates with intelligent AI automation.
            </p>
            <p className="mt-3 text-base font-bold text-brand-navy">Automated Takeoff. Simplified Assemblies. Smarter Estimating.</p>
          </div>
          <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm" role="region" aria-label="Feature comparison table" tabIndex={0}>
            <table className="w-full min-w-[1020px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th scope="col" className="sticky left-0 z-10 bg-slate-100 px-4 py-3 text-left text-xs font-bold text-brand-navy">Features</th>
                  {COMPARE_COLS.map((c, i) => (
                    <th key={c} scope="col" className={`px-3 py-3 text-center text-xs font-bold ${i < 2 ? "bg-orange-100 text-orange-800" : "bg-slate-100 text-brand-navy"}`}>
                      {i < 2 ? <Link href={i === 0 ? "/products/scale" : "/products/scale#editions"} className="underline decoration-orange-500 underline-offset-4">{c === "Scale Plus" ? "Scale+" : c}</Link> : c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((r) =>
                  r[0] === "#" ? (
                    <tr key={r[1]}>
                      <th scope="colgroup" colSpan={COMPARE_COLS.length + 1} className="sticky left-0 bg-brand-navy px-4 py-2 text-left text-xs font-bold uppercase tracking-wider text-white">{r[1]}</th>
                    </tr>
                  ) : (
                  <tr key={r[0]} className="border-t border-slate-100 hover:bg-slate-50">
                    <th scope="row" className="sticky left-0 z-10 min-w-[200px] border-t border-slate-100 bg-white px-4 py-3 text-left text-sm font-semibold text-slate-800">{r[0]}</th>
                    {r.slice(1).map((v, i) => <Cell key={i} v={v} us={i < 2} />)}
                  </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          <p className="mx-auto mt-4 max-w-3xl text-center text-xs leading-relaxed text-slate-500">Competitor information last read from vendor websites on {COMPARE_AS_OF}. {COMPARE_NOTE} Scroll sideways to see every column on a small screen.</p>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className={H2}>Choosing the right tool</h2>
            <p className="mx-auto mt-3 max-w-xl text-slate-600">Each of these products has real strengths. This is where Scale and Scale+ fit next to them.</p>
          </div>
          <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 shadow-sm">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-100 text-xs font-bold text-brand-navy"><tr><th className="px-4 py-3">Competitor</th><th className="px-4 py-3">Established strength</th><th className="px-4 py-3">Where BidcoreAI fits</th></tr></thead>
              <tbody>
                {COMPARE_POSITION.map(([a, b, c]) => (
                  <tr key={a} className="border-t border-slate-100"><th scope="row" className="px-4 py-3 font-bold text-brand-navy">{a}</th><td className="px-4 py-3 text-slate-600">{b}</td><td className="px-4 py-3 text-slate-800">{c}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="bg-[#F6F7F9] py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className={`${H2} text-center`}>What you get with Scale and Scale+</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {COMPARE_POINTS.map(([t, x, tag]) => (
              <div key={t} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold text-brand-navy">{t} {tag && <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 align-middle text-[10px] font-bold uppercase text-slate-600">{tag}</span>}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{x}</p>
              </div>
            ))}
            <div className="rounded-2xl border border-orange-200 bg-orange-50 p-5 shadow-sm">
              <h3 className="text-base font-bold text-brand-navy">Costing standards for India</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">Scale+ prices on CPWD, CPWD E&amp;M and MoRTH codes, or on your own rates, as well as CSI codes for the United States.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-brand-navy py-14 text-center text-white sm:py-16">
        <div className="mx-auto max-w-3xl px-4">
          <h2 className="text-balance text-2xl font-bold sm:text-4xl">Professional Construction Software. Without the Enterprise Price Tag.</h2>
          <p className="mx-auto mt-3 max-w-xl text-slate-300">AI-powered takeoff, simplified assemblies and integrated cost estimating. Built for your desktop and designed for everyday construction professionals.</p>
          <dl className="mt-8 flex flex-wrap justify-center gap-x-14 gap-y-6">
            {[["70%*", "Target time saving"], ["30 days", "Free trial"], ["US and India", "Costing standards"]].map(([b, s]) => (
              <div key={s}><dt className="text-3xl font-bold sm:text-4xl">{b}</dt><dd className="text-sm text-slate-300">{s}</dd></div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/request-demo?product=Scale" className={PRIMARY}>Request a Demo</Link>
            <Link href="/products" className={`${BUTTON} border border-white/40 text-white hover:bg-white/10`}>See all software</Link>
          </div>
          <p className="mx-auto mt-6 max-w-xl text-xs text-slate-400">{COMPARE_FOOTNOTE}</p>
        </div>
      </section>

      <section className="py-14 sm:py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className={`${H2} text-center`}>Questions</h2>
          <div className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200">
            {COMPARE_FAQ.map(([q, a], i) => (
              <details key={q} open={i === 0} className="group p-5">
                <summary className="cursor-pointer text-base font-semibold text-brand-navy">{q}</summary>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{a}</p>
              </details>
            ))}
          </div>
          <p className="mt-8 text-center"><Link href="/pricing" className={GHOST}>Pricing and free trial</Link></p>
        </div>
      </section>
    </div>
  );
}
