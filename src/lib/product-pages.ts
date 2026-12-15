import {
  BadgeCheck,
  Banknote,
  Boxes,
  Building2,
  CalendarClock,
  Calculator,
  ClipboardCheck,
  ClipboardList,
  FileSearch,
  FileStack,
  FileText,
  Gauge,
  HardHat,
  LayoutDashboard,
  ListChecks,
  Mail,
  Megaphone,
  Package,
  Receipt,
  Ruler,
  Scale,
  Search,
  ShieldAlert,
  ShoppingCart,
  Truck,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { TENDER_CONNECT_URL, WEB_APP_OPEN } from "@/lib/app-host";
import { SOFTWARE, downloadPath } from "@/lib/software";
import { signUpHref, type ProductKey, FREE_TRIAL_OPEN, TENDER_CONNECT_DEMO } from "@/lib/app-links";

// Content for the three BidcoreAI product landing pages (Tender Connect, Scale = takeoff with Scale+ = takeoff and cost estimating, Sync = the end-to-end lifecycle) (/products/<slug>), rendered by components/product/ProductLanding.tsx.
//
// Truthfulness rules for this file:
//  - "live" / "coming-soon" = built in the BidcoreAI application. The website shows no label for either: only "planned" features get a visible marker.
//  - "planned"              = not built yet. Never describe it as available.
// Nothing here may state prices, customer counts, testimonials, savings or win-rates.

export type FeatureStatus = "live" | "coming-soon" | "planned";

export interface Cta {
  label: string;
  href: string;
  signedInLabel?: string; // what the button says to a visitor who is signed in (the next step instead of "sign up")
}

export interface Capability {
  icon: LucideIcon;
  title: string;
  /** The practical problem this solves for an Indian construction business. */
  problem: string;
  body: string;
  status: FeatureStatus;
  /** Which of the page's capabilityGroups this belongs to (only on pages that group their capabilities). */
  group?: string;
}

export interface Workflow {
  audience: string;
  steps: string[];
  note?: string;
}

export interface ProductPage {
  slug: string;
  key: ProductKey;
  /** Full brand name, e.g. "Tender Connect" (used in the nav, H1 eyebrow and metadata). */
  name: string;
  availability: "available" | "coming-soon";
  metaTitle: string;
  metaDescription: string;
  headline: string;
  intro: string;
  /** Short list shown beside the hero when no genuine screenshot is available. */
  atAGlance: string[];
  /** Add a real product screenshot here (in /public/images) to show it in the hero. Leave unset until one exists. */
  screenshot?: { src: string; alt: string };
  /** A product illustration shown in the hero when there is no screenshot. */
  visual?: "tender-connect" | "tender-management" | "project-management" | "procurement-management" | "site-management";
  ctas: { primary: Cta; secondary?: Cta; tertiary?: Cta & { disabled?: boolean }; demo?: Cta };
  /** The problem the product solves, as pain and fix pairs, with a before-and-after picture (Tender Connect). */
  problem?: { heading: string; lead: string; points: { title: string; pain: string; fix: string }[] };
  /** A numbered "how to use it" guide; `graphic` picks the picture drawn beside each step. */
  guide?: {
    heading: string;
    lead: string;
    analogy?: string;
    /** One track for each kind of reader; each has its own numbered steps and a picture beside each. */
    tracks: { id: string; audience: string; headline: string; text: string; steps: { title: string; text: string; graphic: "find" | "package" | "invite" | "quote" | "compare" | "profile" | "inbox" | "review" | "submitted" }[]; note?: string }[];
  };
  /** The editions of a product (Scale and Scale+), each with its logo, a definition and what it includes, then a row-by-row comparison. */
  editions?: {
    heading: string;
    lead: string;
    items: { logo: string; name: string; tagline: string; definition: string; bestFor: string }[];
    /** One row per feature; `values` has one entry per item, true or false for a tick or a dash, or short text. */
    compare: { feature: string; values: (boolean | string)[] }[];
  };
  /** Two separate ways to get the product (web and desktop), each with its own button. `disabled` shows the label as a grey, non-clickable note. */
  getIt?: {
    heading: string;
    lead: string;
    items: { name: string; logo: string; text: string; points: string[]; cta: Cta & { disabled?: boolean }; second?: Cta; note?: string }[];
  };
  valueProps: { title: string; body: string }[];
  audiences: { title: string; points: string[] }[];
  capabilitiesHeading: string;
  capabilities: Capability[];
  /** When set, the capabilities are shown under these named groups (in this order), each with its key products beneath. */
  capabilityGroups?: { name: string; lead: string }[];
  workflows: Workflow[];
  benefitsHeading: string;
  benefits: string[];
  access: { heading: string; body: string; rows: [string, string][]; ctas: Cta[] };
  faqs: { q: string; a: string }[];
  finalCta: { heading: string; body: string; ctas: Cta[] };
}

export type ProductSlug = "tender-connect" | "scale" | "sync";

export const productHref = (slug: ProductSlug) => `/products/${slug}`;

const explore = (label: string): Cta => ({ label, href: "#capabilities" });
const pricing: Cta = { label: "View Pricing", href: "/pricing" };
const demo: Cta = { label: "Request a Demo", href: "/request-demo" };
/** Every product has a 30-day free trial, no credit card; Scale and Sync start through Request a Demo, with the product pre-selected on the form. */
const DEMO_PRODUCT: Partial<Record<ProductKey, string>> = {
  "tender-management": "Scale",
  "all-in-one": "Sync",
};
const demoFor = (key: ProductKey): Cta => ({ label: "Request a Demo", href: `/request-demo?product=${encodeURIComponent(DEMO_PRODUCT[key] ?? "")}` });
const tenderConnectLive: Cta = { label: "See Tender Connect", href: productHref("tender-connect") };

/** The free trial: 30 days, per company, no credit card, then the Tender Connect yearly plan. One place to change if that rule changes. */
const TENDER_CONNECT_ACCESS: ProductPage["access"] = {
  heading: "30-day free trial. No credit card.",
  body:
    "Browsing tenders and companies is free. Each company gets a free trial of Tender Connect, with no credit card, for 30 days. After the trial, one yearly plan covers tender packages, invitations and quotation comparison.",
  rows: [
    ["Browse tenders and companies", "Free"],
    ["Answer an invitation and send your quotation", "Free, in your browser"],
    ["Create your first tenders and invite contractors", "30-day free trial per company, no card"],
    ["Keep inviting and comparing after the trial", "Yearly plan"],
    ["Your tenders, quotations and records", "Kept, whatever your plan"],
  ],
  ctas: [
    ...(FREE_TRIAL_OPEN ? [{ label: "Start Free", href: signUpHref("tender-connect") }] : [{ label: "Request a Demo", href: TENDER_CONNECT_DEMO }]),
    { label: "View Pricing", href: "/pricing" },
  ],
};

const COMING_SOON_NOTE = (name: string, key: ProductKey): ProductPage["access"] => ({
  heading: "See it in a live demo",
  body: `Request a demo and a Bidcore team member will show you ${name} and share the pricing. Every product starts with a free trial, no credit card required (30 days); request a demo to start yours.`,
  rows: [
    ["Live demo", "Pick a date and time (IST)"],
    ["Pricing", "Shared in the demo"],
  ],
  ctas: [demoFor(key), { label: "View Plans", href: "/pricing" }],
});

export const PRODUCT_PAGES: ProductPage[] = [
  // ────────────────────────────────────────────────────────────────────────────────────────────── Tender Connect
  {
    slug: "tender-connect",
    key: "tender-connect",
    name: "Tender Connect",
    availability: "available",
    visual: "tender-connect",
    metaTitle: "BidcoreAI | Tender Connect | Find Contractors and Invite Bids",
    metaDescription:
      "BidcoreAI Tender Connect: find qualified contractors by location and trade, build your contractor network, send your own bid form and compare quotations. For India.",
    headline: "Find Qualified Contractors, Build Your Network and Compare Bids",
    intro:
      "Search the Bidcore directory by location and trade, screen bidders with your own questions and invite them. Send a custom bid form, receive quotations online and compare them side by side.",
    atAGlance: [
      "Find contractors by location and trade",
      "Build your own contractor network",
      "Make your own bid form",
      "Invited contractors quote online, free",
      "Share BOQ and tender documents",
      "Receive item-wise quotations on one BOQ",
    ],
    ctas: {
      primary: { label: "Explore Tenders", href: "/tenders" },
      secondary: { label: "Publish a Tender", href: signUpHref("tender-connect", { intent: "publish" }) },
      tertiary: WEB_APP_OPEN ? { label: "Sign Up Free", href: TENDER_CONNECT_URL } : undefined, // no "coming soon" button in the hero while the web app is closed; // Tender Connect on the web (app.bidcore.in/tender-connect): sign up there, or straight into the workspace when already signed in
      demo: { label: "Request a Demo", href: "/request-demo?product=Tender%20Connect" },
    },
    getIt: {
      heading: WEB_APP_OPEN ? "Two ways to use Tender Connect" : "Get Tender Connect for Windows",
      lead: WEB_APP_OPEN ? "Use it in your browser with nothing to install, or install it on your Windows computer. Each is separate: choose the one that suits you." : "Install it on your Windows computer and start a 30-day free trial. No credit card.",
      items: [
        {
          name: "Tender Connect for Desktop",
          logo: "/images/products/tender-connect-v2.webp",
          text: "Install it on your Windows computer. Your projects stay on your computer and it works offline.",
          points: ["30-day free trial from the first time you open it, no card", "One Windows installer (263 MB). If Windows shows 'Windows protected your PC', ignore the warning: click More info, then click Run anyway", "Then a yearly subscription of INR 8,999 per year. Your licence is issued to your registered e-mail"],
          cta: SOFTWARE.find((x) => x.key === "tender-connect")?.available
            ? { label: "Sign up free to download", signedInLabel: "Download for Windows", href: downloadPath(SOFTWARE[0]) }
            : { label: "Download coming soon", href: "#", disabled: true },
          second: { label: "Request a demo", href: TENDER_CONNECT_DEMO },
          note: 'Windows may show "Windows protected your PC" because the installer is new and not yet widely downloaded. Ignore the warning: click More info, then click Run anyway.',
        },
        ...(WEB_APP_OPEN ? [
        {
          name: "Tender Connect on the web",
          logo: "/images/products/tender-connect-v2.webp",
          text: WEB_APP_OPEN ? "Open it in your browser and start a 30-day free trial. No download, no credit card." : "Open it in your browser with nothing to install. We are finishing it: coming soon.",
          points: ["Sign up with a one-time code sent to your email", "Works on any computer or tablet", "Your company account is ready as soon as you sign up"],
          cta: WEB_APP_OPEN ? { label: "Start free trial", href: TENDER_CONNECT_URL } : { label: "Coming soon", href: "#", disabled: true },
        },
        ] : []),
      ],
    },
    problem: {
      heading: "The problem Tender Connect solves",
      lead: "Getting bids for a package usually means the few contractors you already know, documents sent one email at a time, and replies in every format. It is slow, and it can hide a better price from you.",
      points: [
        { title: "Who to invite", pain: "You invite the contractors you already know and miss others who fit the work.", fix: "Search the Bidcore directory by trade and location, and keep your own list." },
        { title: "Sending the documents", pain: "BOQs, drawings and forms go out one email at a time, and bidders chase you for the rest.", fix: "Put them in one tender package and invite everyone at once." },
        { title: "Getting comparable quotes", pain: "Replies arrive as PDFs, sheets and messages, each laid out differently.", fix: "Bidders price your bid form item by item, online." },
        { title: "Comparing the bids", pain: "Retyping rates into a spreadsheet takes time and invites mistakes.", fix: "See every rate side by side on the same BOQ, with the lowest highlighted." },
      ],
    },
    guide: {
      heading: "How Tender Connect works",
      lead: "Tender Connect helps a contractor get quotations from subcontractors for a package of work, and compare them on one BOQ. Use it on your Windows desktop.",
      analogy: "It is the familiar way of collecting three quotes, but every subcontractor prices the same BOQ, so the rates line up item by item.",
      tracks: [
        {
          id: "epc",
          audience: "For EPC Contractors",
          headline: "Create bid packages",
          text: "Package the work trade by trade, invite subcontractors and compare their quotations.",
          steps: [
            { title: "Find subcontractors", text: "Search the Bidcore network by trade and location, and add the companies you trust to your directory.", graphic: "find" },
            { title: "Create the bid package", text: "Make a tender package for one trade, for example Electrical. Add the BOQ (the list of items and quantities), the drawings and the specifications. A package belongs to a project.", graphic: "package" },
            { title: "Invite tenderers", text: "Send the invitation to the subcontractors you chose. Each tenderer gets the same package by email, and you can see who has viewed it.", graphic: "invite" },
            { title: "Receive quotations", text: "Each tenderer opens the link in a web browser, enters a rate against every BOQ item and submits. Nothing to install.", graphic: "quote" },
            { title: "Compare the bids", text: "Tender Connect lines up every rate on the same BOQ, ranked by total, with the lowest rate (L1) for each item highlighted. Export to CSV, then choose your bidder.", graphic: "compare" },
          ],
        },
        {
          id: "subcontractor",
          audience: "For Subcontractors and Small Contractors",
          headline: "Get invited and send your quotation",
          text: "Answer an invitation online. You do not need the software to quote.",
          steps: [
            { title: "Add your company", text: "List your company on Bidcore with your trades and city, so contractors can find you. You can also quote without a listing when you are invited.", graphic: "profile" },
            { title: "Receive the invitation", text: "When a contractor invites you, the invitation arrives by email with a link to the package.", graphic: "inbox" },
            { title: "Review the scope", text: "Open the link and read the BOQ, drawings and specifications. Check the quantities and the due date.", graphic: "review" },
            { title: "Enter your rates", text: "Type a rate against every BOQ item, answer any questions and attach your documents.", graphic: "quote" },
            { title: "Submit online", text: "Send the quotation from your browser. The contractor sees it next to the others, item by item.", graphic: "submitted" },
          ],
          note: "Looking for work? Browse live tenders on Bidcore.in for free, and use the eligibility check to see whether a tender fits your company before you spend time on a quotation.",
        },
      ],
    },
    valueProps: [
      {
        title: "Build your contractor network",
        body: "Find companies in the Bidcore directory you have not worked with yet, add the ones you already know, and invite them again on the next tender.",
      },
      {
        title: "Your own bid form",
        body: "Decide what bidders price and answer: BOQ lines, questions and alternates. Save the form as a template and reuse it.",
      },
      {
        title: "Compare bids side by side",
        body: "Every bidder prices the same BOQ lines, so quotations line up item by item instead of arriving as mismatched PDFs.",
      },
    ],
    audiences: [
      {
        title: "General Contractors and EPC Companies",
        points: [
          "Create tender packages with a BOQ and bid form",
          "Invite selected contractors and subcontractors",
          "Share BOQs, drawings, specifications and submission requirements",
          "Review contractor quotations side by side",
          "Keep tender documents and bid responses organised in one package",
          "Be found through the contractor directory on Bidcore.in (listed companies with an active plan)",
        ],
      },
      {
        title: "Subcontractors",
        points: [
          "Browse construction tenders on Bidcore.in",
          "Receive tender invitations by email",
          "Review the scope and documents online",
          "Price the bid form item by item and attach supporting documents",
          "Build a company profile so contractors can find you",
        ],
      },
      {
        title: "Small and Growing Contractors",
        points: [
          "Use a structured tendering workflow without a large tender administration team",
          "Keep project information and quotations together",
          "Find relevant tenders through the searchable list on Bidcore.in",
          "Check your eligibility before you invest time in a quotation",
        ],
      },
    ],
    capabilitiesHeading: "What you can do in Tender Connect",
    capabilities: [
      {
        icon: Users,
        title: "Contractor Network",
        problem: "The right contractor for this location may be one you do not know yet.",
        body: "Search the Bidcore directory by location and trade, keep your own list of contractors and subcontractors, and invite them to each new tender.",
        status: "live",
      },
      {
        icon: ClipboardList,
        title: "Custom Bid Forms",
        problem: "A fixed format does not fit every package.",
        body: "Design your own tender form with BOQ line items, Yes / No or written questions and alternates. Copy a standard form, edit it and save it as a template.",
        status: "live",
      },
      {
        icon: Mail,
        title: "Tender Invitations",
        problem: "Sourcing only from known contacts limits who quotes.",
        body: "Invite companies from the Bidcore directory or your own network. Your tender goes only to them and does not appear on the Tenders page.",
        status: "live",
      },
      {
        icon: Search,
        title: "Tender Discovery and Search",
        problem: "Finding relevant tenders across portals and groups is slow.",
        body: "Search the tenders on Bidcore.in by state, city, category and keywords. Browsing is free.",
        status: "live",
      },
      {
        icon: FileStack,
        title: "BOQ and Document Sharing",
        problem: "Bidders waste time chasing drawings, BOQs and specifications.",
        body: "Attach the BOQ, bid form and tender documents to the package. The documents in a package go to the companies you invite, so keep internal files out of it.",
        status: "live",
      },
      {
        icon: FileText,
        title: "Structured Quotation Submission",
        problem: "Quotations sent as ad-hoc files are hard to check and compare.",
        body: "Invited companies open the emailed link, price your bid form item by item, attach supporting documents and submit online. They need no software or account.",
        status: "live",
      },
      {
        icon: ClipboardCheck,
        title: "Bidder Questionnaire and Eligibility",
        problem: "Reviewing unsuitable bidders costs time.",
        body: "Add a qualification questionnaire to screen on experience and capability, and run Go / No-Go eligibility checks against the tender's requirements and your company profile. Missing information is shown as 'review', never as a pass.",
        status: "live",
      },
      {
        icon: Building2,
        title: "Contractor Company Profiles",
        problem: "Good subcontractors are hard to discover by name alone.",
        body: "Add your company information to be listed on Bidcore.in.",
        status: "live",
      },
      {
        icon: Scale,
        title: "Bid Comparison",
        problem: "Comparing quotations by hand in spreadsheets invites errors.",
        body: "Item-wise rates from every bidder are shown side by side on the same BOQ, with the lowest rate highlighted, bidders ranked by total, their answers and attachments alongside, and a CSV export.",
        status: "live",
      },
      {
        icon: BadgeCheck,
        title: "Free Trial and Subscription",
        problem: "Teams hesitate to commit before they have tried the workflow.",
        body: "Try Tender Connect free with no credit card, for 30 days, then continue on a yearly plan. Browsing and your past records never depend on a plan.",
        status: "live",
      },
    ],
    workflows: [],
    benefitsHeading: "Built for how Indian contractors source and win work",
    benefits: [
      "Item-wise BOQ quotations in rupees, ready to compare",
      "Invitations, quotations and comparison in one place",
      "Eligibility and Go / No-Go checks before you bid",
      "Packages, documents and quotations stay private to the companies involved",
      "Works for large EPC companies and small, growing contractors alike",
    ],
    access: TENDER_CONNECT_ACCESS,
    faqs: [
      {
        q: "Who is Tender Connect for?",
        a: "General Contractors and EPC companies that need to source subcontractors. Subcontractors answer their invitations online without the software.",
      },
      {
        q: "Is Tender Connect a desktop or a web application?",
        a: "Tender Connect is Windows desktop software: your projects stay on your computer. Invited contractors always answer in their browser, without installing anything.",
      },
      {
        q: "How do I get started?",
        a: "Request a demo to get Tender Connect. To be invited to tenders, add your company to the Bidcore directory.",
      },
      {
        q: "What does it cost?",
        a: "Browsing is free, and so is answering an invitation. Each company gets a free trial of Tender Connect, with no credit card, for 30 days. After that, a yearly plan applies. Contact us for pricing.",
      },
      {
        q: "Is the free trial per person?",
        a: "No. It is per company, so colleagues share one trial and creating another login does not start another. The trial is 30 days.",
      },
      {
        q: "How is Tender Connect related to Scale and Sync?",
        a: "Tender Connect is its own product for creating tenders, inviting contractors and comparing quotations. Scale is fast takeoff in AI or Manual Mode, Scale+ is takeoff and cost estimating, and Sync is the end-to-end lifecycle. Sync includes Tender Connect and Scale+, so a contractor on Sync prices the package in Scale+ and sources it through Tender Connect.",
      },
      {
        q: "Can I keep a tender private?",
        a: "Yes. A tender you send from Tender Connect goes only to the companies you invite and does not appear on the Tenders page.",
      },
    ],
    finalCta: {
      heading: "Send your first tender to contractors",
      body: "Browse live tenders now, or request a demo of Tender Connect.",
      ctas: [
        { label: "Explore Tenders", href: "/tenders" },
        { label: "Publish Your First Tender", href: signUpHref("tender-connect", { intent: "publish" }) },
        pricing,
        demo,
      ],
    },
  },

  // ────────────────────────────────────────────────────────────────────────────────────────────────── Scale
  {
    slug: "scale",
    visual: "tender-management",
    key: "tender-management",
    name: "Scale",
    availability: "coming-soon",
    metaTitle: "BidcoreAI Scale and Scale+ | Fast Takeoff and CPWD, MoRTH Cost Estimating for Indian Contractors",
    metaDescription:
      "BidcoreAI Scale is fast takeoff from PDF drawings, in AI Mode or Manual Mode. Scale+ adds cost estimating on CPWD Civil, CPWD E&M and MoRTH codes, your own rates and AI agents, for Indian EPC and general contractors.",
    headline: "Smarter Takeoff. Simplified Cost Estimating.",
    intro:
      "Scale and Scale+ are AI-powered desktop software designed to help construction professionals work faster and more efficiently. Scale combines precision measurement, AI Auto Detection, automated quantity takeoff, project-wide AI Run and easy-to-build custom assemblies, helping reduce takeoff time by up to 70% compared to conventional software workflows.* In AI Mode the AI does the first pass and you review and apply it; in Manual Mode you measure the drawing yourself on screen. Scale+ extends these capabilities with simplified assembly-based cost estimating, material, labour and equipment costing, and country-specific costing standards: in India, CPWD, CPWD E&M and MoRTH codes or your own rates. Start with a 30-day free trial, no credit card required. (*Target time saving; actual time saved varies with the project and the drawings.)",
    atAGlance: [
      "Scale: fast takeoff from PDF drawings",
      "Scale: AI Mode and Manual Mode",
      "Scale: auto takeoff, count a symbol once, find the rest",
      "Scale+: adds cost estimating",
      "Scale+: CPWD Civil, CPWD E&M and MoRTH codes",
      "Scale+: your own Company cost model, rates and AI agents",
    ],
    ctas: {
      primary: explore("Explore Scale and Scale+"),
      secondary: demoFor("tender-management"),
      tertiary: pricing,
    },
    valueProps: [
      {
        title: "Fast takeoff, and you choose the mode",
        body: "AI Mode proposes the counts and measurements for speed; Manual Mode lets your estimator measure on screen. Your estimator reviews and applies every AI proposal, so speed does not cost accuracy.",
      },
      {
        title: "Priced from rate analysis, not guesswork",
        body: "In Scale+, Auto Assign matches BOQ lines to rate analyses in the cost model. A line it cannot price stays empty and is reported, so you decide.",
      },
      {
        title: "Your rates beside the schedule of rates",
        body: "In Scale+, copy items from CPWD or MoRTH into your Company cost model and set your own rates. The published rate is never edited.",
      },
    ],
    audiences: [
      {
        title: "EPC and General Contractors",
        points: ["Measure the drawings in Scale, then price building, road and infrastructure BOQs in Scale+ on the cost model the tender uses", "Reuse your own rates across projects", "See which lines are priced and which still need a decision"],
      },
      {
        title: "Estimators and Quantity Surveyors",
        points: ["Measure PDF drawings and group quantities under Sub Heads or Chapters", "Count repeat symbols once and confirm the rest", "In Scale+, ask an AI agent about the estimate and approve what it proposes"],
      },
      {
        title: "Subcontractors and Specialist Contractors",
        points: ["Price your own scope on your own rates in Scale+", "Respond to tender packages with item-wise quotations through Tender Connect"],
      },
    ],
    editions: {
      heading: "Scale and Scale+",
      lead: "Scale is the takeoff product. Scale+ is takeoff and cost estimating: it adds the cost models and rates that price what you measure.",
      items: [
        {
          logo: "/images/products/scale-v2.webp",
          name: "Scale",
          tagline: "Takeoff",
          definition:
            "Fast takeoff from PDF drawings, in AI Mode or Manual Mode. In AI Mode the AI proposes counts, lengths and areas and you review and apply them; in Manual Mode you measure on screen yourself. Count a symbol once and find the rest, and group the quantities under Sub Heads or Chapters.",
          bestFor: "Estimators, quantity surveyors and subcontractors who need accurate quantities and do their pricing elsewhere.",
        },
        {
          logo: "/images/products/scale-plus-v2.webp",
          name: "Scale+",
          tagline: "Takeoff and cost estimating",
          definition:
            "Everything in Scale, plus cost estimating: price the BOQ on the CPWD Civil, CPWD E&M and MoRTH codes or your own Company cost model and rates, with Auto Assign and AI agents that propose and wait for your approval. (For US users, BidcoreAI Scale Plus prices on CSI codes at bidcoreai.com.)",
          bestFor: "EPC and general contractors who measure the drawings and price the bid in one place.",
        },
      ],
      compare: [
        { feature: "AI Mode: the AI proposes counts, lengths and areas from PDF drawings", values: [true, true] },
        { feature: "Manual Mode: measure counts, lengths and areas yourself on screen", values: [true, true] },
        { feature: "Auto takeoff: count a symbol once, find the rest", values: [true, true] },
        { feature: "Group quantities under Sub Heads or Chapters", values: [true, true] },
        { feature: "Cost estimating on CPWD Civil, CPWD E&M and MoRTH codes", values: [false, true] },
        { feature: "Your own Company cost model and rates", values: [false, true] },
        { feature: "Auto Assign of BOQ lines to rate analyses", values: [false, true] },
        { feature: "AI agents that propose, with your approval", values: [false, true] },
      ],
    },
    capabilitiesHeading: "Scale and Scale+ capabilities",
    capabilityGroups: [
      { name: "Scale: takeoff", lead: "Count and measure the drawings fast, in AI Mode or Manual Mode, with every AI count reviewed by a person." },
      { name: "Scale+: takeoff and cost estimating", lead: "Everything in Scale, plus the cost models, rates, BOQ and AI agents that price what you measured." },
    ],
    capabilities: [
      {
        icon: Ruler,
        title: "AI Mode",
        problem: "Counting symbols and measuring runs by hand takes days and misses things.",
        body: "AI symbol detection reads PDF drawings and proposes counts, lengths and areas, so the first pass is fast. Nothing is used until a person reviews and applies it.",
        status: "coming-soon",
        group: "Scale: takeoff",
      },
      {
        icon: Ruler,
        title: "Manual Mode",
        problem: "Sometimes you want to measure a drawing yourself.",
        body: "Measure counts, lengths and areas on screen with the takeoff tools and keep the quantities by trade, in the same project as the drawings.",
        status: "coming-soon",
        group: "Scale: takeoff",
      },
      {
        icon: Search,
        title: "Auto Takeoff",
        problem: "The same device appears on every sheet.",
        body: "Pick a symbol once and Auto Count finds the matching symbols across the drawing for you to confirm, so repeat counts stop being repeat work.",
        status: "coming-soon",
        group: "Scale: takeoff",
      },
      {
        icon: Ruler,
        title: "Earthwork (cut and fill)",
        problem: "Working out cut and fill by hand is slow and easy to get wrong.",
        body: "Draw the site boundary, mark contour areas with their existing and proposed levels, and set stripping depth, swell and shrink. Earthwork calculates cut and fill volumes in cubic yards, with a cut and fill map and a report.",
        status: "coming-soon",
        group: "Scale: takeoff",
      },
      {
        icon: Ruler,
        title: "Joist Tool",
        problem: "Floor and roof joists are tedious to count one by one, and area divided by span over-counts an L-shaped bay.",
        body: "Mark the framed area, set direction, spacing and size, and the rim, blocking and hanger rules. The Joist tool lays each member out inside the real outline and returns counts, lengths, a cut list and an Excel report.",
        status: "coming-soon",
        group: "Scale: takeoff",
      },
      {
        icon: Gauge,
        title: "AI Agents",
        problem: "Finding and checking a figure in a large estimate takes time.",
        body: "Ask the Agent X assistant about the project and the estimate in plain language, or connect your own AI assistant with your own key. Agents propose and a person approves; nothing changes silently.",
        status: "coming-soon",
        group: "Scale+: takeoff and cost estimating",
      },
      {
        icon: Calculator,
        title: "Cost Estimation on CPWD and MoRTH Cost Models",
        problem: "Rate analysis by hand is slow and hard to audit.",
        body: "Resource-based costing with CPWD Civil, CPWD E&M and MoRTH cost models. Auto Assign matches BOQ lines to rate analyses and notes every line it priced from another model; lines it cannot price are left empty.",
        status: "coming-soon",
        group: "Scale+: takeoff and cost estimating",
      },
      {
        icon: Boxes,
        title: "Company Cost Model and Your Own Rates",
        problem: "Published rates are not what your own crews and suppliers cost.",
        body: "Duplicate items from CPWD or MoRTH into your own Company cost model, set your own rate, and keep several named cost models. The master data is only read, never changed.",
        status: "coming-soon",
        group: "Scale+: takeoff and cost estimating",
      },
      {
        icon: ClipboardList,
        title: "BOQ and Market Rate References",
        problem: "BOQs live in spreadsheets that drift from the estimate, and rate decisions need a reference.",
        body: "Build the project BOQ in the workspace, including item-rate BOQs for government tenders, with market-rate, vendor-quote and historical-bid references beside your pricing.",
        status: "coming-soon",
        group: "Scale+: takeoff and cost estimating",
      },
    ],
    workflows: [
      {
        audience: "From drawing to priced BOQ",
        steps: ["Set Up Project", "Take Off in AI or Manual Mode", "Review and Apply", "Build the BOQ", "Assign Rate Analyses", "Review the Estimate"],
        note: "Review every counted quantity and priced line before you rely on it: the figures depend on the inputs and rates you choose.",
      },
    ],
    benefitsHeading: "Why estimators use Scale and Scale+",
    benefits: [
      "Fast takeoff in AI Mode or Manual Mode, with a person in control",
      "Scale+: CPWD Civil, CPWD E&M and MoRTH codes in the estimate",
      "Scale+: your own rates beside the published ones",
      "Unpriced lines are shown, not guessed",
    ],
    access: COMING_SOON_NOTE("Scale", "tender-management"),
    faqs: [
      {
        q: "What is Scale?",
        a: "The takeoff product of BidcoreAI: fast takeoff from PDF drawings, in AI Mode (the AI proposes, a person reviews every count before it is used) or Manual Mode (you measure on screen).",
      },
      {
        q: "What is Scale+ and how is it different from Scale?",
        a: "Scale+ is takeoff and cost estimating. It includes everything in Scale and adds cost estimation on the CPWD Civil, CPWD E&M and MoRTH cost models or your own Company cost model and rates, Auto Assign of rate analyses to BOQ lines, the BOQ, and AI agents that propose and wait for your approval.",
      },
      {
        q: "How is Scale+ different from Sync?",
        a: "Scale+ is takeoff and cost estimating. Sync includes everything in Scale+ and Tender Connect and adds the tender cost, tender document analysis, Go / No-Go, schedules, project management, procurement and site operations.",
      },
      {
        q: "Which cost models are supported?",
        a: "CPWD Civil, CPWD E&M and MoRTH, plus company cost models you create from them. Check results against your own rates and the tender conditions before relying on them.",
      },
      {
        q: "Can I use Scale in the UAE, Singapore or another Asian country?",
        a: "India is the live market today. The takeoff and your own Company cost model (in Scale+) do not depend on a country, so tell us where you work and we will plan it with you.",
      },
      {
        q: "How do I get started?",
        a: "Request a demo and a Bidcore team member will show you the product and share the pricing.",
      },
    ],
    finalCta: {
      heading: "Measure your next drawing, then price it on the cost model the tender uses",
      body: "Bring drawings and a BOQ. We will show the takeoff in Scale and the pricing in Scale+, and which lines still need a decision.",
      ctas: [demoFor("tender-management"), tenderConnectLive],
    },
  },

  // ─────────────────────────────────────────────────────────────────────────────────────────────────── Sync
  {
    slug: "sync",
    visual: "project-management",
    key: "all-in-one",
    name: "Sync",
    availability: "coming-soon",
    metaTitle: "BidcoreAI Sync | End-to-End Construction Lifecycle Software for India and Asia",
    metaDescription:
      "BidcoreAI Sync connects tender analysis, takeoff, estimating, scheduling, budgeting, procurement and site operations on one platform for Indian EPC and general contractors.",
    headline: "One Platform from Tender to Site: the Whole Construction Lifecycle",
    intro:
      "Sync carries one project from the tender notice to the site. It includes everything in Scale+ (takeoff and cost estimating) and Tender Connect, and adds tender document analysis, Go / No-Go, the tender schedule, project management, procurement and site operations, so the numbers you bid with are the numbers you build against.",
    atAGlance: [
      "Tender documents analysed with page references",
      "Takeoff, BOQ and estimating on CPWD and MoRTH cost models (Scale+)",
      "Tender schedule and a separate project schedule",
      "Budget, daily progress, procurement and site crews",
      "Subcontractor invitations through Tender Connect",
    ],
    ctas: {
      primary: explore("Explore Sync"),
      secondary: demoFor("all-in-one"),
      tertiary: pricing,
    },
    valueProps: [
      {
        title: "One project, one set of numbers",
        body: "The estimate, schedule and budget are built on the same project, so a change in one is visible in the others.",
      },
      {
        title: "From tender notice to site record",
        body: "Read the tender, decide to bid, price it, win it, plan it and record the work without re-entering anything.",
      },
      {
        title: "Built for Indian cost practice",
        body: "Rupees, GST, CPWD and MoRTH cost models, Indian WBS templates and tender structures such as MoRTH / NHIDCL highway EPC RFPs.",
      },
    ],
    audiences: [
      {
        title: "EPC and General Contractors",
        points: ["Assess a tender, price it, plan it and run it in one workspace", "Track budget against plan and the schedule against progress", "Source subcontractors through Tender Connect"],
      },
      {
        title: "Infrastructure and Highway Contractors",
        points: ["Work through highway RFPs clause by clause and track corrigenda", "Use road and highway WBS templates and productivity-based durations", "Assess schedule risk with P50 / P80 / P90 outcomes"],
      },
      {
        title: "Subcontractors and Site Teams",
        points: ["Track job costing and progress billing for the work you receive", "Plan your own crews and equipment", "Log daily progress, site visits and existing conditions with photos"],
      },
    ],
    capabilitiesHeading: "Sync capabilities",
    capabilityGroups: [
      { name: "Tender Management", lead: "Win the work: read the tender, decide whether to bid, price it and bring subcontractors in." },
      { name: "Project Management", lead: "Run it on the numbers you bid with: budget, schedule, progress and procurement." },
      { name: "Site Operations", lead: "Put crews and equipment on the plan and release the work." },
    ],
    capabilities: [
      {
        icon: FileSearch,
        title: "Tender Document Analysis",
        problem: "Key conditions are buried in hundreds of pages.",
        body: "Scan issued tender documents for clauses on bid security, insurance, damages, milestones and more. Each finding shows its document and page, and a topic that is not found is reported as not found, never as not required.",
        group: "Tender Management",
        status: "coming-soon",
      },
      {
        icon: ClipboardCheck,
        title: "Eligibility and Go / No-Go",
        problem: "Bidding on a tender you do not qualify for wastes effort.",
        body: "Assess a tender against your Company Intelligence (turnover, net worth, credentials, commitments). Results are pass, fail, review or conditional; missing data is a review, and a restriction is a red flag but never an automatic No-Go.",
        group: "Tender Management",
        status: "coming-soon",
      },
      {
        icon: ListChecks,
        title: "Bid Pack Checklist and Submission Review",
        problem: "It is easy to miss a required form or annexure.",
        body: "A checklist for the bid pack, ticked from your documents, takeoff, estimate and schedule, currently built around MoRTH / NHIDCL highway EPC RFPs, with a draft .docx. Signatures and seals are always left for you to confirm.",
        group: "Tender Management",
        status: "coming-soon",
      },
      {
        icon: Ruler,
        title: "Everything in Scale+",
        problem: "Estimating tools that stop at the BOQ leave the rest to spreadsheets.",
        body: "Scale takeoff and Scale+ cost estimating: fast takeoff in AI or Manual Mode, auto takeoff, AI agents, the BOQ, and cost estimation on CPWD Civil, CPWD E&M and MoRTH codes or your own rates, plus the Tender Cost workspace.",
        group: "Tender Management",
        status: "coming-soon",
      },
      {
        icon: Gauge,
        title: "Tender Schedule, WBS and Productivity",
        problem: "A bid needs a credible programme, not a guess.",
        body: "Build a tender schedule from a Work Breakdown Structure and standard productivity rates, view it as a Gantt chart, and keep a separate Project Schedule for the job you win.",
        group: "Tender Management",
        status: "coming-soon",
      },
      {
        icon: Megaphone,
        title: "Tender Connect Included",
        problem: "Subcontractor quotations arrive as mismatched files.",
        body: "Create tender packages, invite contractors from the Bidcore directory and compare item-wise quotations on one BOQ. See Tender Connect.",
        group: "Tender Management",
        status: "live",
      },
      {
        icon: Banknote,
        title: "Budget and Cost Control",
        problem: "Overruns are noticed late.",
        body: "Sync the budget from the estimate, then track project cost against it in rupees, with approved changes and the forecast.",
        group: "Project Management",
        status: "coming-soon",
      },
      {
        icon: CalendarClock,
        title: "Project Schedule, Calendars and Risk",
        problem: "A single-date schedule hides uncertainty.",
        body: "A project Gantt with actual dates and baselines, a Preconstruction Calendar for tender dates, a Project Management Calendar for the job, and schedule risk with P50 / P80 / P90 outcomes.",
        group: "Project Management",
        status: "coming-soon",
      },
      {
        icon: HardHat,
        title: "Daily Progress and Site Records",
        problem: "Site records arrive late and in different formats.",
        body: "Daily progress reports of manpower, work done, materials and issues, plus site visits and existing-conditions surveys with photos.",
        group: "Project Management",
        status: "coming-soon",
      },
      {
        icon: ShoppingCart,
        title: "Procurement: Orders, Log and Change Orders",
        problem: "Orders tracked in chats and sheets lose their status.",
        body: "Purchase orders from draft to closed, a procurement log with supplier, lead time and onsite status, and change orders recorded against the project cost.",
        group: "Project Management",
        status: "coming-soon",
      },
      {
        icon: Truck,
        title: "Material Requirements, RFQs and Delivery Tracking",
        problem: "Requirements, quotations and deliveries sit in separate places.",
        body: "Generating material requirements from the BOQ, comparing supplier quotations and tracking deliveries as one linked workflow is not available yet.",
        group: "Project Management",
        status: "planned",
      },
      {
        icon: Wrench,
        title: "Site Operations: Crews, Equipment and Work Packages",
        problem: "Crews and machines get double-booked.",
        body: "A day-level calendar with conflict checks, a workforce directory, work packages with work orders, subcontractor capacity and a dashboard that shows where each figure comes from.",
        group: "Site Operations",
        status: "coming-soon",
      },
      {
        icon: Boxes,
        title: "Productivity-based Crew Planning, Material Tracking and Billing",
        problem: "Plans and measured site output are not linked.",
        body: "Shift calendars, productivity-based crew planning, material integration, subcontractor measurement and billing, and variations and claims are on the roadmap and are not available yet.",
        group: "Site Operations",
        status: "planned",
      },
    ],
    workflows: [
      {
        audience: "From tender notice to site record",
        steps: ["Analyse the Tender", "Check Eligibility and Decide", "Take Off and Estimate", "Invite and Compare Subcontractors", "Win, Budget and Schedule", "Procure, Run the Site and Report"],
        note: "Planned, not yet available: automatic material requirements from the BOQ, comparing supplier quotations, and subcontractor measurement and billing.",
      },
    ],
    benefitsHeading: "What a connected lifecycle gives you",
    benefits: [
      "The estimate you bid with becomes the budget you track",
      "Every tender finding traces back to a document and page",
      "Tender schedule and project schedule kept separate and in step",
      "Separate views for General Contractors and subcontractors",
    ],
    access: COMING_SOON_NOTE("Sync", "all-in-one"),
    faqs: [
      {
        q: "What is Sync?",
        a: "The end-to-end lifecycle product of BidcoreAI: tender analysis, takeoff and estimating, scheduling, budgeting, procurement and site operations on one platform.",
      },
      {
        q: "Does Sync include Scale, Scale+ and Tender Connect?",
        a: "Yes. Everything in Scale+ (which includes Scale) and Tender Connect is part of Sync. Scale on its own is for teams that only need takeoff, Scale+ is for takeoff and cost estimating, and Tender Connect on its own is for inviting contractors and comparing quotations.",
      },
      {
        q: "Does it guarantee that I will win a tender?",
        a: "No. It helps you read, check, price and prepare a bid, then run the job. Eligibility results are decision support and missing information is always shown for your review.",
      },
      {
        q: "Which tender documents does the bid pack support?",
        a: "The bid-pack checklist is currently built around MoRTH / NHIDCL highway EPC RFPs, with lease-auction and works-contract formats. Other tender structures are not claimed.",
      },
      {
        q: "Can I use Sync outside India?",
        a: "India is the live market today. For the UAE, Singapore and other Asian countries, tell us where you work and we will plan it with you.",
      },
      {
        q: "How do I get started?",
        a: "Request a demo and a Bidcore team member will show you the product and share the pricing.",
      },
    ],
    finalCta: {
      heading: "Run the job from the same numbers you bid with",
      body: "Request a demo and bring a tender. We will take it from the documents to the site plan with you.",
      ctas: [demoFor("all-in-one"), tenderConnectLive],
    },
  },
];

export const getProductPage = (slug: string): ProductPage | undefined => PRODUCT_PAGES.find((p) => p.slug === slug);
export const PRODUCT_SLUG_LIST = PRODUCT_PAGES.map((p) => p.slug);
