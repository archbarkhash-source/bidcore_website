"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Calculator, CheckCircle2, ClipboardList, FileSearch, Gauge, HardHat, Mail, Ruler, Search, Send, Sparkles, type LucideIcon } from "lucide-react";
import { signUpHref, FREE_TRIAL_OPEN, TENDER_CONNECT_DEMO } from "@/lib/app-links";

const SALES_EMAIL = "barkha@bidcoreai.com";
const mailto = (subject: string, ask: string) =>
  `mailto:${SALES_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`Hello,\n\n${ask}\n\nCompany:\nNumber of users:\nContact number:\n`)}`;

type TabKey = "tender-connect" | "scale" | "scale-plus" | "sync";

interface Feature {
  title: string;
  /** One or two sentences on what it does. Left out where the title says it all. */
  body?: string;
}

interface Group {
  heading: string;
  icon: LucideIcon;
  features: Feature[];
}

interface Product {
  key: TabKey;
  name: string;
  /** The label on the tab. */
  tab: string;
  /** Under the tab name, in the tab itself. */
  short: string;
  tagline: string;
  /** Who it is for. */
  bestFor: string;
  /** What the "Request a Demo" form calls it. */
  interest: string;
  href: string;
  /** Other products this one contains, shown as links to their tabs. */
  includes?: TabKey[];
  groups: Group[];
}

// The pricing page is one tab per product. No price is shown on the website: Tender Connect has a free trial, Scale, Scale+ and Sync go through Request a Demo.
// The descriptions follow the product pages (lib/product-pages.ts); do not claim anything here that those pages do not.
const PRODUCTS: Product[] = [
  {
    key: "tender-connect",
    name: "Tender Connect",
    tab: "Tender Connect",
    short: "Tenders and quotations",
    tagline: "Find contractors, invite them and manage quotations.",
    bestFor: "Contractors who invite subcontractor quotations and compare them.",
    interest: "Tender Connect",
    href: "/products/tender-connect",
    groups: [
      {
        heading: "Tendering",
        icon: Send,
        features: [
          { title: "Create tender packages with a BOQ and bid form" },
          { title: "Invite contractors from your network or the Bidcore contractor directory" },
          { title: "Share the BOQ, bid form and documents", body: "With the companies you invite." },
          { title: "Compare item-wise quotations side by side", body: "On one BOQ, so the lowest and the odd one out are easy to see." },
        ],
      },
      {
        heading: "Bidding",
        icon: FileSearch,
        features: [
          { title: "Go / No-Go eligibility checks", body: "Before you invest time in a quotation." },
          { title: "BOQ pricing, documents and checklists" },
          { title: "A company profile so contractors can find you" },
        ],
      },
    ],
  },
  {
    key: "scale",
    name: "Scale",
    tab: "Scale",
    short: "Takeoff",
    tagline: "AI-powered takeoff and auto takeoff from PDF drawings.",
    bestFor: "Estimators and quantity surveyors who count and measure drawings by hand and do their pricing elsewhere.",
    interest: "Scale",
    href: "/products/scale",
    groups: [
      {
        heading: "Takeoff",
        icon: Ruler,
        features: [
          {
            title: "AI-powered takeoff from PDF drawings",
            body: "AI symbol detection reads the drawing and proposes counts, lengths and areas. Your estimator reviews and applies each one.",
          },
          {
            title: "Auto takeoff",
            body: "Count a symbol once. Auto Count finds the matching symbols across the drawing for you to confirm, so repeat counts stop being repeat work.",
          },
          {
            title: "Measure and group quantities",
            body: "Group quantities under Sub Heads or Chapters.",
          },
        ],
      },
    ],
  },
  {
    key: "scale-plus",
    name: "Scale+",
    tab: "Scale+",
    short: "Takeoff and cost estimating",
    tagline: "Takeoff and cost estimating on the cost model your tender uses.",
    bestFor: "EPC and general contractors who measure the drawings and price the BOQ on CPWD, CPWD E&M and MoRTH cost models or their own rates.",
    interest: "Scale+",
    href: "/products/scale#editions",
    includes: ["scale"],
    groups: [
      {
        heading: "Cost estimation",
        icon: Calculator,
        features: [
          { title: "CPWD Civil, CPWD E&M and MoRTH cost models", body: "Resource-based costing on the cost model your tender uses." },
          {
            title: "Auto Assign rate analyses to BOQ lines",
            body: "A line it cannot price stays empty and is reported, so you decide.",
          },
          {
            title: "Your own Company cost model and rates",
            body: "Copy items from CPWD or MoRTH and set your own rates. The published rate is never edited.",
          },
          { title: "BOQ, item-rate BOQ and market-rate references" },
        ],
      },
      {
        heading: "AI agents",
        icon: Sparkles,
        features: [
          {
            title: "AI agents that propose, you approve",
            body: "Ask Agent X about the project and the estimate in plain language, or connect your own AI assistant. Nothing changes silently.",
          },
        ],
      },
    ],
  },
  {
    key: "sync",
    name: "Sync",
    tab: "Sync",
    short: "The whole lifecycle",
    tagline: "The whole lifecycle, from tender to site.",
    bestFor: "EPC and general contractors who want tender, estimate, budget and site on one set of numbers.",
    interest: "Sync",
    href: "/products/sync",
    includes: ["scale-plus", "tender-connect"],
    groups: [
      {
        heading: "Tender Management",
        icon: FileSearch,
        features: [
          { title: "Tender document analysis", body: "With document and page references." },
          { title: "Eligibility and Go / No-Go assessment, and the bid pack checklist" },
          { title: "Tender cost and estimated project cost" },
          { title: "Tender schedule, WBS and productivity" },
        ],
      },
      {
        heading: "Project Management",
        icon: ClipboardList,
        features: [
          { title: "Budget and cost control, scheduling and Gantt" },
          { title: "Daily Progress Reports, site visits, RA bills and monthly MIS" },
          { title: "Procurement log, purchase orders and change orders" },
        ],
      },
      {
        heading: "Site Operations",
        icon: HardHat,
        features: [{ title: "Resource planning, crews and equipment" }, { title: "Work packages and subcontractor capacity" }],
      },
    ],
  },
];

// What sits in the tabs that Sync includes, in a line each, so the Sync tab does not repeat the whole of Scale and Tender Connect.
const INCLUDED_SUMMARY: Record<"scale" | "scale-plus" | "tender-connect", { icon: LucideIcon; text: string }> = {
  scale: { icon: Ruler, text: "AI takeoff and auto takeoff" },
  "scale-plus": { icon: Gauge, text: "Takeoff, cost estimation, BOQ and AI agents" },
  "tender-connect": { icon: Send, text: "Tendering and quotations" },
};

// How a drawing becomes a priced BOQ: the first three steps are Scale, the last is Scale+. Shown on the Scale and Scale+ tabs.
const SCALE_FLOW = [
  { icon: Ruler, title: "Open the drawing", body: "Upload the PDF drawing." },
  { icon: Sparkles, title: "AI proposes", body: "Counts, lengths and areas." },
  { icon: CheckCircle2, title: "You review and apply", body: "Nothing is used until you do." },
  { icon: Calculator, title: "Price the BOQ", body: "On CPWD, MoRTH or your rates." },
];

export default function PricingPlans({ initial = "tender-connect" }: { initial?: TabKey }) {
  const [active, setActive] = useState<TabKey>(initial);
  const product = PRODUCTS.find((p) => p.key === active) ?? PRODUCTS[0];
  const trial = product.key === "tender-connect";
  const ctaHref = trial ? (FREE_TRIAL_OPEN ? signUpHref("tender-connect") : TENDER_CONNECT_DEMO) : `/request-demo?product=${encodeURIComponent(product.interest)}`;

  return (
    <div>
      <div role="tablist" aria-label="Products" className="mx-auto grid max-w-5xl gap-2 rounded-2xl border border-slate-200 bg-white p-2 sm:grid-cols-4">
        {PRODUCTS.map((p) => {
          const on = p.key === active;
          return (
            <button
              key={p.key}
              role="tab"
              type="button"
              id={`tab-${p.key}`}
              aria-selected={on}
              aria-controls={`panel-${p.key}`}
              onClick={() => setActive(p.key)}
              className={`rounded-xl px-4 py-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                on ? "bg-brand-navy text-white shadow-sm" : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span className="block text-sm font-semibold">{p.tab}</span>
              <span className={`mt-0.5 block text-xs ${on ? "text-slate-300" : "text-slate-500"}`}>{p.short}</span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`panel-${product.key}`} aria-labelledby={`tab-${product.key}`} className="mx-auto mt-6 max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-6 border-b border-slate-200 bg-slate-50 p-6 sm:p-8 md:flex-row md:items-stretch md:justify-between">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold text-brand-navy sm:text-3xl">{product.name}</h2>
            <p className="mt-2 text-base text-slate-700">{product.tagline}</p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              <span className="font-semibold text-slate-800">Best for: </span>
              {product.bestFor}
            </p>
            <Link href={product.href} className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand-accent hover:underline">
              About {product.name} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 md:w-72 md:shrink-0">
            <p className="text-lg font-bold text-brand-navy">{product.key === "tender-connect" ? "Free trial: 30 days desktop, 14 days web" : "30-day free trial"}</p>
            <ul className="mt-2 space-y-1 text-xs text-slate-600">
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-600" /> No credit card required
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-600" /> Request a demo to see pricing after the trial
              </li>
            </ul>
            <Link href={ctaHref} className="mt-4 block rounded-full bg-brand-accent px-5 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-brand-accent-light">
              {FREE_TRIAL_OPEN && trial ? "Start Free Trial" : "Request Your Free Trial"}
            </Link>
            <a
              href={mailto(`Pricing request: ${product.name}`, `Please share the pricing for ${product.name}.`)}
              className="mt-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-brand-navy hover:underline"
            >
              <Mail className="h-3.5 w-3.5" /> Or ask us for pricing
            </a>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {(product.key === "scale" || product.key === "scale-plus") && (
            <div className="mb-8">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">From drawing to priced BOQ</h3>
              <ol className="mt-3 grid gap-3 sm:grid-cols-4">
                {(product.key === "scale" ? SCALE_FLOW.slice(0, 3) : SCALE_FLOW).map((s, i) => (
                  <li key={s.title} className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-navy text-amber-400">
                      <s.icon className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-brand-navy">
                        {i + 1}. {s.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-600">{s.body}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {product.includes && (
            <div className="mb-8 rounded-xl border border-brand-navy/15 bg-brand-navy/[0.03] p-4 sm:p-5">
              <p className="text-sm font-bold uppercase tracking-wide text-brand-navy">
                Includes everything in
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {product.includes.map((k) => {
                  const inc = PRODUCTS.find((p) => p.key === k);
                  const sum = INCLUDED_SUMMARY[k as "scale" | "scale-plus" | "tender-connect"];
                  if (!inc || !sum) return null;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setActive(k)}
                      className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3 text-left transition hover:border-brand-navy"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-navy text-amber-400">
                        <sum.icon className="h-4 w-4" />
                      </span>
                      <span>
                        <span className="block text-sm font-semibold text-brand-navy">{inc.name}</span>
                        <span className="mt-0.5 block text-xs text-slate-600">{sum.text}</span>
                        <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-brand-accent">
                          See what is in it <ArrowRight className="h-3 w-3" />
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-700">Plus, only in Sync:</p>
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            {product.groups.map((g) => (
              <div key={g.heading} className="rounded-xl border border-slate-200 p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-brand-navy">
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-navy text-amber-400">
                    <g.icon className="h-4 w-4" />
                  </span>
                  {g.heading}
                </h3>
                <ul className="mt-4 space-y-3">
                  {g.features.map((f) => (
                    <li key={f.title} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>
                        <span className="block text-sm font-medium text-slate-900">{f.title}</span>
                        {f.body && <span className="mt-0.5 block text-sm leading-relaxed text-slate-600">{f.body}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {(product.key === "scale" || product.key === "scale-plus") && (
            <p className="mt-5 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <Search className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
              AI and auto takeoff propose; your estimator stays in control and reviews every count and measurement before it is used.
            </p>
          )}
        </div>
      </div>

      <p className="mt-6 text-center text-sm text-slate-600">
        Need several seats for a larger team?{" "}
        <a
          href={mailto("Pricing request: BidcoreAI (multiple seats)", "Please share the pricing for BidcoreAI with multiple seats.")}
          className="font-medium text-brand-accent hover:underline"
        >
          Request pricing
        </a>
        .
      </p>
    </div>
  );
}
