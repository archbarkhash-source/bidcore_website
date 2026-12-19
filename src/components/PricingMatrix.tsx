import Link from "next/link";
import { Check, Minus } from "lucide-react";

// The pricing page: one simple "what is in each product" matrix. Tender Connect is the upcoming web-based tendering platform: no price, no trial and no licence while it is not open. Scale, Scale+ and Sync are by request. Same rows as the product pages (lib/product-pages.ts); a product only gets a tick for what its page says it has.
// Scale+ includes Scale, and Sync includes Scale+ and Tender Connect, so each has a tick on every row the products inside it have.
type Cell = boolean;
// [Tender Connect, Scale, Scale+, Sync]
type Row = [label: string, tenderConnect: Cell, scale: Cell, scalePlus: Cell, sync: Cell];

const COLUMNS = [
  { key: "tender-connect", name: "Tender Connect", sub: "Web platform, coming soon", interest: "Tender Connect" },
  { key: "scale", name: "Scale", sub: "Takeoff", interest: "Scale" },
  { key: "scale-plus", name: "Scale+", sub: "Takeoff & cost estimating", interest: "Scale+" },
  { key: "sync", name: "Sync", sub: "Everything, tender to site", interest: "Sync", highlight: true },
] as const;

const GROUPS: { heading: string; rows: Row[] }[] = [
  {
    heading: "Tendering & quotations",
    rows: [
      ["Find opportunities: search open tenders", true, false, false, true],
      ["Create tender packages with a BOQ and bid form", true, false, false, true],
      ["Invite contractors to submit a bid, from your network or the Bidcore contractor directory", true, false, false, true],
      ["Share the BOQ, bid form and documents with the companies you invite", true, false, false, true],
      ["Compare item-wise quotations side by side on one BOQ", true, false, false, true],
      ["Go / No-Go eligibility checks", true, false, false, true],
      ["Company profile so contractors can find you", true, false, false, true],
    ],
  },
  {
    heading: "Takeoff & cost estimating",
    rows: [
      ["Fast takeoff, AI Mode: symbol detection and counts for you to review", false, true, true, true],
      ["Fast takeoff, Manual Mode: measure counts, lengths and areas yourself", false, true, true, true],
      ["Auto takeoff: Auto Count of matching symbols", false, true, true, true],
      ["Earthwork and Joist tools", false, true, true, true],
      ["AI agents: Agent X, and your own AI assistant, with your approval", false, false, true, true],
      ["Cost estimation on CPWD Civil, CPWD E&M and MoRTH codes", false, false, true, true],
      ["Auto Assign of rate analyses to BOQ lines", false, false, true, true],
      ["Your own Company cost model and rates", false, false, true, true],
      ["BOQ, item-rate BOQ and market-rate references", false, false, true, true],
    ],
  },
  {
    heading: "Tender management",
    rows: [
      ["Tender document analysis with document and page references", false, false, false, true],
      ["Bid pack checklist", false, false, false, true],
      ["Tender cost and estimated project cost", false, false, false, true],
      ["Tender schedule, WBS and productivity", false, false, false, true],
    ],
  },
  {
    heading: "Project management",
    rows: [
      ["Budget and cost control, scheduling and Gantt", false, false, false, true],
      ["Daily Progress Reports, site visits, RA bills and monthly MIS", false, false, false, true],
      ["Procurement log, purchase orders and change orders", false, false, false, true],
    ],
  },
  {
    heading: "Site operations",
    rows: [
      ["Resource planning, crews and equipment", false, false, false, true],
      ["Work packages and subcontractor capacity", false, false, false, true],
    ],
  },
];

function Mark({ on, label }: { on: boolean; label: string }) {
  return on ? (
    <span role="img" aria-label={`${label}: included`} className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-navy text-white">
      <Check className="h-3.5 w-3.5" strokeWidth={3} />
    </span>
  ) : (
    <span role="img" aria-label={`${label}: not included`} className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-300">
      <Minus className="h-3.5 w-3.5" />
    </span>
  );
}

export default function PricingMatrix() {
  return (
    <section aria-labelledby="matrix-heading" className="mt-10">
      <div className="text-center">
        <h2 id="matrix-heading" className="text-2xl font-bold text-brand-navy">
          Compare what is in each product
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">Scale+ adds cost estimating to Scale, which is takeoff. Sync includes everything in Scale+ and Tender Connect, and adds tender management, project management and site operations.</p>
      </div>

      {/* On a phone the table keeps a readable width and scrolls sideways inside its own card (the page itself never scrolls sideways). */}
      <p className="mt-6 text-center text-xs text-slate-500 sm:hidden">Swipe the table sideways to compare all four products.</p>
      <div className="mx-auto mt-8 max-w-5xl overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[620px] table-fixed border-collapse text-left sm:min-w-0">
          <caption className="sr-only">Features in Tender Connect, Scale, Scale+ and Sync</caption>
          <thead>
            <tr className="align-top">
              <th scope="col" className="w-[28%] bg-slate-50 p-3 text-left sm:p-5">
                <span className="block text-base font-bold text-brand-navy">Feature</span>
                <span className="mt-1 hidden text-xs font-normal text-slate-500 sm:block">Four products. Scale+ includes Scale. Sync includes Scale+ and Tender Connect.</span>
              </th>
              {COLUMNS.map((c) => {
                const trial = c.key === "tender-connect";
                const demo = `/request-demo?product=${encodeURIComponent(c.interest)}`;
                return (
                  <th key={c.key} scope="col" className={`p-2 text-center align-bottom sm:p-4 ${"highlight" in c && c.highlight ? "bg-amber-50" : "bg-slate-50"}`}>
                    <span className="block text-sm font-bold text-brand-navy sm:text-base">{c.name}</span>
                    <span className="mt-1 hidden text-xs font-normal text-slate-500 sm:block">{c.sub}</span>
                    {trial ? (
                      <>
                        <span className="mt-2 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 ring-1 ring-amber-200 sm:mt-3 sm:px-2.5 sm:text-[11px]">Coming soon</span>
                        <Link href="/products/tender-connect" className="mt-2 block rounded-full border border-slate-300 bg-white px-2 py-2 text-[11px] font-semibold leading-tight text-brand-navy transition hover:border-slate-400 sm:mt-3 sm:px-3 sm:text-xs">
                          Learn more
                        </Link>
                      </>
                    ) : (
                      <>
                        <span className="mt-2 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800 ring-1 ring-emerald-200 sm:mt-3 sm:px-2.5 sm:text-[11px]">30-day free trial</span>
                        <Link href={demo} className="mt-2 block rounded-full bg-brand-accent px-2 py-2 text-[11px] font-semibold leading-tight text-white transition hover:bg-brand-accent-light sm:mt-3 sm:px-3 sm:text-xs">
                          Request Free Trial
                        </Link>
                        <Link href={demo} className="mt-1.5 block rounded-full border border-slate-300 bg-white px-2 py-2 text-[11px] font-semibold leading-tight text-brand-navy transition hover:border-slate-400 sm:px-3 sm:text-xs">
                          Request a Demo
                        </Link>
                      </>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          {GROUPS.map((g) => (
            <tbody key={g.heading}>
              <tr>
                <th colSpan={5} scope="colgroup" className="border-y border-slate-200 bg-slate-100 px-3 py-2.5 sm:px-5 text-left text-xs font-bold uppercase tracking-wider text-slate-600">
                  {g.heading}
                </th>
              </tr>
              {g.rows.map(([label, tc, scale, scalePlus, sync]) => (
                <tr key={label} className="border-b border-slate-100 last:border-b-0">
                  <th scope="row" className="px-3 py-3 text-left text-[13px] font-normal leading-snug text-slate-800 sm:px-5 sm:text-sm">
                    {label}
                  </th>
                  <td className="px-1 py-3 text-center sm:px-3">
                    <Mark on={tc} label={`${label}, Tender Connect`} />
                  </td>
                  <td className="px-1 py-3 text-center sm:px-3">
                    <Mark on={scale} label={`${label}, Scale`} />
                  </td>
                  <td className="px-1 py-3 text-center sm:px-3">
                    <Mark on={scalePlus} label={`${label}, Scale+`} />
                  </td>
                  <td className="bg-amber-50/60 px-1 py-3 text-center sm:px-3">
                    <Mark on={sync} label={`${label}, Sync`} />
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}
