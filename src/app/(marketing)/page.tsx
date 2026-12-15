import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Building2, CalendarClock, ClipboardCheck, EyeOff, Globe2, HardHat, MapPin, MessagesSquare, Network, Search, Send, Truck, UserPlus, Users, Wrench } from "lucide-react";
import { productLogo } from "@/lib/product-logos";
import type { ReactNode } from "react";
import { GrowNetworkGraphic, InvitedBidGraphic, LocationMatchGraphic, InviteGraphic, Skyline } from "@/components/graphics/NetworkGraphics";
import { BidFormGraphic, BiddersBoardGraphic, OpportunityBoardGraphic, QuotationCompareGraphic } from "@/components/graphics/TenderConnectGraphics";
import { daysLeft, formatDate } from "@/lib/bidcore-api";
import { getHomeOpportunities, type HomeOpportunity } from "@/lib/home-opportunities";
import { BIDCORE_LINKEDIN, TENDER_CONNECT_DEMO, appLoginUrl } from "@/lib/app-links";

// The homepage is about the NETWORK, not the software: find opportunities, find contractors, invite and get quotes, join free. The software has its own Products menu.
// Everything claimed here must be something the site or Tender Connect really does today; no counts, testimonials or sample tenders.
export const revalidate = 60;

// No openGraph block here on purpose: one on this page would replace the layout's and drop the share picture (opengraph-image.tsx). The title and description below are used for sharing too.
export const metadata: Metadata = {
  title: "Bidcore.in | India's Contractor Network & Private Construction Opportunities",
  description:
    "Find private construction tenders, subcontracting opportunities, contractors and material suppliers across India. Invite contractors with Tender Connect and join the contractor network for free with Bidcore.",
  alternates: { canonical: "/" },
};

const JOIN = "/sign-in";
const PUBLISH = "/sign-in?intent=publish";
const SUPPLY = "/tenders?keywords=supply%2Cmaterial%2Cprocurement";

const BUTTON = "inline-flex items-center justify-center gap-2 rounded-md px-6 py-3 text-sm font-semibold transition";
const PRIMARY = `${BUTTON} bg-orange-500 text-white hover:bg-orange-400`;
const WHITE = `${BUTTON} bg-white text-brand-navy hover:bg-slate-200`;
const DARK = `${BUTTON} bg-brand-navy text-white hover:bg-brand-navy-light`;
const ON_DARK = `${BUTTON} border border-white/40 text-white hover:bg-white/10`;
const H2 = "text-balance text-2xl font-bold tracking-tight sm:text-4xl";
const WRAP = "mx-auto max-w-7xl px-4 sm:px-6";

export default async function Home() {
  const opportunities = await getHomeOpportunities(3);
  return (
    <div className="bg-white">
      <Hero />
      <Problems />
      <Benefits />
      <Opportunities ok={opportunities.ok} items={opportunities.items} />
      <PublishShare />
      <TenderConnectQuotes />
      <BuildNetwork />
      <HowItWorks />
      <Vision />
      <LinkedInCommunity />
      <FinalCta />
      <SoftwareLinks />
    </div>
  );
}

/* ── 01 Hero ───────────────────────────────────────────────────────────────────────────────────────────────────── */

function Hero() {
  return (
    <section className="relative flex flex-col overflow-hidden bg-brand-navy text-white lg:min-h-[600px] lg:justify-center">
      <div className={`${WRAP} relative z-10 w-full py-12 lg:py-16`}>
        <div className="max-w-xl">
          <h1 className="text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">India&apos;s Contractor Network</h1>
          <p className="mt-5 text-xl font-semibold text-orange-400 sm:text-2xl">Find Opportunities. Find Contractors. Build Connections.</p>
          <p className="mt-4 max-w-lg text-base text-slate-300 sm:text-lg">
            Find qualified contractors in your project location with Tender Connect, then invite them to your tender and get quotes.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/tenders" className={PRIMARY}>
              <Search className="h-4 w-4" /> Find Tenders
            </Link>
            <Link href="/contractors" className={WHITE}>
              <Users className="h-4 w-4" /> Find Contractors
            </Link>
            <Link href={PUBLISH} className={ON_DARK}>
              <Send className="h-4 w-4" /> Publish a Tender
            </Link>
            <Link href={TENDER_CONNECT_DEMO} className={ON_DARK}>
              Request a Demo
            </Link>
          </div>
          <p className="mt-5 text-sm text-slate-300">
            <strong className="font-semibold text-white">Join the network for free.</strong> Expand your business beyond your existing connections.
          </p>
        </div>
      </div>
      <div className="relative aspect-[4/3] w-full sm:aspect-[16/9] lg:absolute lg:inset-y-0 lg:right-0 lg:aspect-auto lg:w-[68%]">
        <Image
          src="/images/photos/team-on-site.webp"
          alt="A construction team in safety helmets on a bridge construction site"
          fill
          sizes="(min-width: 1024px) 68vw, 100vw"
          loading="eager"
          fetchPriority="high"
          className="object-cover object-[80%_35%]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-brand-navy via-transparent via-25% to-transparent lg:bg-gradient-to-r lg:via-brand-navy/20" aria-hidden />
      </div>
    </section>
  );
}

/* ── 02 Problems and solutions ─────────────────────────────────────────────────────────────────────────────────── */

const PROBLEMS: { icon: ReactNode; problem: string; solution: string }[] = [
  { icon: <Network />, problem: "Limited contractor networks", solution: "Discover new contractors" },
  { icon: <MessagesSquare />, problem: "Scattered opportunities", solution: "Find requirements in one place" },
  { icon: <Search />, problem: "Hard to find the right contractor", solution: "See type, trades and city" },
  { icon: <Send />, problem: "Fragmented tender messages", solution: "Invite from one place" },
  { icon: <EyeOff />, problem: "Limited business visibility", solution: "Showcase your company" },
];

function Problems() {
  return (
    <section className="py-14 sm:py-20">
      <div className={WRAP}>
        <h2 className={`${H2} mx-auto max-w-3xl text-center text-brand-navy`}>Construction Opportunities Should Not Be Limited to Personal Connections</h2>
        <ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {PROBLEMS.map((p) => (
            <li key={p.problem} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 lg:flex-col lg:text-center">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-navy text-orange-400 [&>svg]:h-6 [&>svg]:w-6">{p.icon}</span>
              <span>
                <span className="block text-sm text-slate-500">{p.problem}</span>
                <span className="mx-auto my-3 hidden h-0.5 w-8 bg-orange-400 lg:block" aria-hidden />
                <span className="mt-1 block text-base font-semibold leading-snug text-brand-navy lg:mt-0">{p.solution}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── 03 Who benefits ───────────────────────────────────────────────────────────────────────────────────────────── */

const AUDIENCES: { icon: ReactNode; title: string; photo: string; alt: string; points: string[]; cta: string; href: string }[] = [
  {
    icon: <Building2 />,
    title: "EPC Companies & General Contractors",
    photo: "/images/photos/planning-meeting.webp",
    alt: "A project team reviewing drawings in a meeting room beside a construction site",
    points: ["Find contractors by type and city", "Invite companies to your tenders", "Receive and compare quotes in Tender Connect"],
    cta: "Find Contractors",
    href: "/contractors",
  },
  {
    icon: <Wrench />,
    title: "Subcontractors & Specialist Contractors",
    photo: "/images/photos/engineers-with-plans.webp",
    alt: "Engineers in safety helmets discussing a construction drawing on site",
    points: ["Find subcontracting packages", "Showcase your trades and company", "Get found by EPC and general contractors"],
    cta: "Find Tenders",
    href: "/tenders",
  },
  {
    icon: <Truck />,
    title: "Material Suppliers",
    photo: "/images/photos/site-materials.webp",
    alt: "A building site with a concrete mixer truck, reinforcement steel and two engineers",
    points: ["Find material requirements", "Add your company details", "Reach new construction customers"],
    cta: "Explore Supply Opportunities",
    href: SUPPLY,
  },
];

function Benefits() {
  return (
    <section className="bg-[#F6F7F9] py-14 sm:py-20">
      <div className={WRAP}>
        <h2 className={`${H2} text-center text-brand-navy`}>Connecting Every Construction Business</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {AUDIENCES.map((a) => (
            <article key={a.title} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="relative aspect-[16/9] bg-brand-navy">
                <Image src={a.photo} alt={a.alt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover" />
                <span className="absolute -bottom-5 left-6 flex h-11 w-11 items-center justify-center rounded-full bg-orange-500 text-white ring-4 ring-white [&>svg]:h-5 [&>svg]:w-5">{a.icon}</span>
              </div>
              <div className="flex flex-1 flex-col p-6 pt-8">
                <h3 className="text-lg font-bold leading-snug text-brand-navy">{a.title}</h3>
                <ul className="mt-4 flex-1 space-y-2.5 text-sm text-slate-600">
                  {a.points.map((pt) => (
                    <li key={pt} className="flex gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" aria-hidden />
                      {pt}
                    </li>
                  ))}
                </ul>
                <Link href={a.href} className={`${DARK} mt-6`}>
                  {a.cta} <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── 04 Latest opportunities ───────────────────────────────────────────────────────────────────────────────────── */

function Opportunities({ ok, items }: { ok: boolean; items: HomeOpportunity[] }) {
  return (
    <section className="py-14 sm:py-20">
      <div className={WRAP}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className={`${H2} text-brand-navy`}>Open Construction Tenders</h2>
            <p className="mt-2 text-slate-600">Private requirements, subcontracting packages and government tenders open now.</p>
          </div>
          <Link href="/tenders" className={DARK}>
            View All Tenders <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {!ok ? (
          <p className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">Tenders are temporarily unavailable. Please try again in a few minutes.</p>
        ) : items.length === 0 ? (
          <div className="mt-8 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
            <Send className="mx-auto h-10 w-10 text-orange-500" />
            <p className="mt-4 text-lg font-semibold text-brand-navy">No tenders are open right now.</p>
            <p className="mt-1 text-sm text-slate-600">Have a package of your own? Invite contractors to it with Tender Connect.</p>
            <Link href={PUBLISH} className={`${PRIMARY} mt-5`}>
              Publish a Tender
            </Link>
          </div>
        ) : (
          <ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.slice(0, 3).map((t) => (
              <OpportunityCard key={t.id} t={t} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function OpportunityCard({ t }: { t: HomeOpportunity }) {
  const left = daysLeft(t.closing_date);
  return (
    <li className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-orange-300 hover:shadow-md">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        {t.kind === "private" && <span className="rounded-full bg-orange-50 px-2.5 py-1 text-orange-700">Private requirement</span>}
        {t.kind === "government" && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">Government tender</span>}
        {t.kind === "psu" && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">Government/PSU tender</span>}
        {t.category && <span className="rounded-full border border-slate-200 px-2.5 py-1 text-slate-600">{t.category}</span>}
        {left !== null && left >= 0 && <span className="ml-auto text-emerald-700">{left === 0 ? "Closes today" : `${left} day${left === 1 ? "" : "s"} left`}</span>}
      </div>
      <h3 className="mt-3 line-clamp-3 font-semibold leading-snug text-brand-navy" title={t.title}>
        {t.title}
      </h3>
      {t.summary && <p className="mt-2 line-clamp-2 text-sm text-slate-500">{t.summary}</p>}
      <dl className="mt-auto space-y-1.5 pt-4 text-sm text-slate-600">
        {t.location && (
          <div className="flex items-center gap-2">
            <dt className="sr-only">Location</dt>
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
            <dd>{t.location}</dd>
          </div>
        )}
        <div className="flex items-center gap-2">
          <dt className="sr-only">Submission deadline</dt>
          <CalendarClock className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
          <dd>{t.closing_date ? `Submit by ${formatDate(t.closing_date)}` : "No closing date given"}</dd>
        </div>
      </dl>
      <Link href={`/tenders/${t.slug}`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-orange-600 hover:text-orange-500">
        View Details <ArrowRight className="h-4 w-4" />
      </Link>
    </li>
  );
}

/* ── 05 Create once, invite many ─────────────────────────────────────────────────────────────────────────── */

// What an installed copy of Tender Connect really does: it invites Bidcore directory companies, who bid online. It cannot put a tender on the public /tenders
// list or give the publisher a link to share, so no step says either.
const PUBLISH_STEPS = ["Sign up on Bidcore", "Create your tender in Tender Connect", "Invite contractors from the Bidcore directory", "Receive quotes"];

function PublishShare() {
  return (
    <section className="bg-orange-50/60 py-14 sm:py-20">
      <div className={`${WRAP} grid items-center gap-10 lg:grid-cols-2`}>
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-600">Create Once. Invite Many.</p>
          <h2 className={`${H2} mt-2 text-brand-navy`}>Reach Contractors Beyond Your Existing Network</h2>
          <ol className="mt-7 space-y-3">
            {PUBLISH_STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-navy text-sm font-bold text-white">{i + 1}</span>
                <span className="font-medium text-slate-800">{s}</span>
              </li>
            ))}
          </ol>
          <Link href={PUBLISH} className={`${PRIMARY} mt-8`}>
            Publish a Tender <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <InviteGraphic />
      </div>
    </section>
  );
}

/* ── Tender Connect: find contractors, invite, receive quotes, compare; and the invitation to join the network ──── */

// "Qualified" is backed by what the software does: search by location and trade, then screen bidders with a questionnaire. Bidcore does not vet the listed companies, so nothing here says it does.
const FIND_POINTS: { icon: ReactNode; text: string }[] = [
  { icon: <MapPin />, text: "Search by project location" },
  { icon: <Wrench />, text: "Match by trade" },
  { icon: <ClipboardCheck />, text: "Qualify with a bidder questionnaire" },
  { icon: <Users />, text: "Build your own contractor network" },
];

// What the software and bidcore.in do today: the program sends the invitation through bidcore.in, the contractor answers and bids on an online page opened from
// the e-mail (6-digit code, no account), and the bids come back to the program's comparison.
const QUOTE_STEPS: { label: string; title: string; text: string; graphic: ReactNode }[] = [
  {
    label: "Step 1 · Prepare",
    title: "Make your own bid form",
    text: "BOQ items to price and questions to answer. Save it as a template for the next tender.",
    graphic: <BidFormGraphic />,
  },
  {
    label: "Step 2 · Invite",
    title: "Invite contractors to your tender",
    text: "Choose companies from the Bidcore directory or your own network, and track each one's status.",
    graphic: <BiddersBoardGraphic />,
  },
  {
    label: "Step 3 · Receive",
    title: "Contractors send quotes online",
    text: "Directory companies open your email invitation, confirm with a code, view documents and bid. No software or account needed.",
    graphic: <InvitedBidGraphic />,
  },
  {
    label: "Step 4 · Compare",
    title: "Compare quotes side by side",
    text: "Item-wise rates on one BOQ, with the lowest highlighted and bidders ranked.",
    graphic: <QuotationCompareGraphic />,
  },
];

function TenderConnectQuotes() {
  return (
    <section id="tender-connect" className="scroll-mt-32 bg-gradient-to-br from-[#1b4a94] to-[#0f2447] py-14 text-white sm:py-20">
      <div className={WRAP}>
        <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-10">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-400">Tender Connect Software</p>
            <h2 className={`${H2} mt-2 lg:text-5xl`}>
              Find Qualified Contractors <span className="text-orange-400">in Your Project Location</span>
            </h2>
            <ul className="mt-6 space-y-3">
              {FIND_POINTS.map((p) => (
                <li key={p.text} className="flex items-center gap-3 font-medium">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 text-orange-400 [&>svg]:h-5 [&>svg]:w-5">{p.icon}</span>
                  {p.text}
                </li>
              ))}
            </ul>
            <Link href="/contractors" className={`${PRIMARY} mt-7`}>
              <Search className="h-4 w-4" /> Find Contractors
            </Link>
          </div>
          <LocationMatchGraphic />
        </div>

        <p className="mt-14 border-t border-white/15 pt-10 text-center text-xl font-bold sm:text-2xl">Then Invite, Receive Quotes and Compare Bids</p>

        <div className="mt-8 space-y-12 sm:space-y-16">
          {QUOTE_STEPS.map((s, i) => (
            <div key={s.label} className="grid items-center gap-6 lg:grid-cols-2 lg:gap-10">
              <div className={i % 2 === 1 ? "lg:order-2" : ""}>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-400">{s.label}</p>
                <h3 className="mt-3 text-2xl font-bold leading-tight sm:text-3xl">{s.title}</h3>
                <p className="mt-3 max-w-md text-blue-100">{s.text}</p>
              </div>
              <div className={i % 2 === 1 ? "lg:order-1" : ""}>{s.graphic}</div>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/products/tender-connect" className={WHITE}>
            Explore Tender Connect <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href={TENDER_CONNECT_DEMO} className={ON_DARK}>
            Request a Demo
          </Link>
        </div>
        <p className="mt-3 text-center text-sm text-blue-100">Free trial per company, no card: 30 days on the desktop, 14 days on the web. Then a yearly plan.</p>

        <div className="mt-14 grid items-center gap-6 rounded-2xl bg-white p-6 text-brand-navy sm:p-10 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600">For contractors</p>
            <h3 className="mt-3 text-2xl font-bold leading-tight sm:text-3xl">Join the Contractor Network. Get Invited to Tenders.</h3>
            <p className="mt-3 max-w-md text-slate-600">Add your company free, so companies using Tender Connect can find you and invite you to quote.</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link href="/add-company" className={PRIMARY}>
                <UserPlus className="h-4 w-4" /> Add Your Company
              </Link>
              <Link href="/invite" className={DARK}>
                <Send className="h-4 w-4" /> Invite a Company
              </Link>
            </div>
          </div>
          <OpportunityBoardGraphic />
        </div>
      </div>
    </section>
  );
}

/* ── 06 Build your network ─────────────────────────────────────────────────────────────────────────────────────── */

const NETWORK_POINTS: { icon: ReactNode; text: string }[] = [
  { icon: <Search />, text: "Discover contractors" },
  { icon: <Building2 />, text: "Explore company profiles" },
  { icon: <Users />, text: "View contacts when signed in" },
  { icon: <UserPlus />, text: "Invite companies you know" },
];

function BuildNetwork() {
  return (
    <section className="bg-brand-navy py-14 text-white sm:py-20">
      <div className={`${WRAP} grid items-center gap-10 lg:grid-cols-2`}>
        <div className="order-last lg:order-first">
          <GrowNetworkGraphic />
        </div>
        <div>
          <h2 className={H2}>Your Network. Your Business. More Opportunities.</h2>
          <p className="mt-4 max-w-lg text-slate-300">More than a tender list. Join and browse the network free, with no software to install.</p>
          <ul className="mt-7 grid grid-cols-2 gap-3">
            {NETWORK_POINTS.map((p) => (
              <li key={p.text} className="rounded-xl border border-white/10 bg-white/5 p-4">
                <span className="text-orange-400 [&>svg]:h-6 [&>svg]:w-6">{p.icon}</span>
                <span className="mt-2 block text-sm font-semibold">{p.text}</span>
              </li>
            ))}
          </ul>
          <Link href={JOIN} className={`${PRIMARY} mt-8`}>
            Start Building Your Network <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ── 07 How it works ───────────────────────────────────────────────────────────────────────────────────────────── */

const STEPS: { icon: ReactNode; title: string; text: string }[] = [
  { icon: <UserPlus />, title: "Register for Free", text: "Create your account and add your company." },
  { icon: <Search />, title: "Discover or Invite", text: "Find opportunities and companies, or invite contractors to your tender." },
  { icon: <HardHat />, title: "Connect and Grow", text: "Build relationships and expand your network." },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-32 py-14 sm:py-20">
      <div className={`${WRAP} text-center`}>
        <h2 className={`${H2} text-brand-navy`}>Get Started in Three Simple Steps</h2>
        <ol className="relative mt-12 grid gap-10 md:grid-cols-3">
          <li className="absolute left-[16%] right-[16%] top-10 hidden border-t-2 border-dashed border-orange-300 md:block" aria-hidden />
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative">
              <span className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-full border-2 border-orange-400 bg-white text-orange-600 [&>svg]:h-8 [&>svg]:w-8">
                {s.icon}
                <span className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-brand-navy text-xs font-bold text-white">{i + 1}</span>
              </span>
              <h3 className="mt-4 text-lg font-bold text-brand-navy">{s.title}</h3>
              <p className="mx-auto mt-1 max-w-xs text-sm text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
        <Link href={JOIN} className={`${PRIMARY} mt-10`}>
          Join the Network for Free
        </Link>
        <p className="mt-3 text-sm text-slate-500">
          Already a member?{" "}
          <Link href={appLoginUrl()} className="font-medium text-orange-600 hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </section>
  );
}

/* ── 08 Vision ─────────────────────────────────────────────────────────────────────────────────────────────────── */

function Vision() {
  return (
    <section className="relative overflow-hidden bg-[#F6F7F9] pb-28 pt-14 sm:pb-36 sm:pt-20">
      <Skyline className="absolute inset-x-0 bottom-0 h-28 w-full text-slate-300 sm:h-36" />
      <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6">
        <Globe2 className="mx-auto h-10 w-10 text-orange-500" aria-hidden />
        <h2 className={`${H2} mt-4 text-brand-navy`}>Building a More Connected Indian Construction Industry</h2>
        <p className="mt-4 text-slate-600">
          Our vision is a contractor network that connects construction businesses across India, so that finding contractors and new work depends less on whom you already know.
        </p>
        <p className="mt-6 text-lg font-bold text-brand-navy">Better Connections. More Opportunities. Stronger Businesses.</p>
      </div>
    </section>
  );
}

/* ── 09 LinkedIn community ──────────────────────────────────────────────────────────────────────────────────────── */

function LinkedInCommunity() {
  return (
    <section className="border-t border-slate-200 py-10">
      <div className={`${WRAP} flex flex-col items-center justify-between gap-5 text-center md:flex-row md:text-left`}>
        <div>
          <h2 className="text-xl font-bold text-brand-navy">Stay Connected with India&apos;s Construction Industry</h2>
          <p className="mt-1 text-sm text-slate-600">Follow us for construction opportunities and subcontracting requirements.</p>
        </div>
        <a href={BIDCORE_LINKEDIN} target="_blank" rel="noopener noreferrer" className={`${BUTTON} bg-[#0A66C2] text-white hover:opacity-90`}>
          Follow Bidcore on LinkedIn <ArrowRight className="h-4 w-4" />
        </a>
      </div>
    </section>
  );
}

/* ── Quick links to the software, at the bottom of the page ─────────────────────────────────────────────────────── */

const SOFTWARE: { logo: string; name: string; text: string; href: string }[] = [
  { logo: productLogo("tender-connect")!, name: "Tender Connect", text: "Find contractors, invite and receive quotes", href: "/products/tender-connect" },
  { logo: productLogo("scale")!, name: "BidcoreAI Scale", text: "AI-powered Takeoff", href: "/products/scale" },
  { logo: productLogo("scale-plus")!, name: "BidcoreAI Scale+", text: "Takeoff and Cost Estimating", href: "/products/scale#editions" },
  { logo: productLogo("sync")!, name: "BidcoreAI Sync", text: "End-to-End Software", href: "/products/sync" },
];

function SoftwareLinks() {
  return (
    <section className="py-12">
      <div className={WRAP}>
        <h2 className="flex items-center justify-center gap-2.5 text-xl font-bold text-brand-navy sm:text-2xl">
          <Image src="/images/bidcoreai-logo.png" alt="BidcoreAI" width={395} height={100} className="h-8 w-auto rounded-md sm:h-9" />
          Software
        </h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {SOFTWARE.map((s) => (
            <li key={s.name}>
              <Link href={s.href} className="group flex h-full items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 transition hover:border-orange-300 hover:shadow-md">
                <Image src={s.logo} alt={`${s.name} logo`} width={96} height={96} className="h-24 w-24 shrink-0 rounded-[20px]" />
                <span className="flex-1">
                  <span className="block font-bold text-brand-navy">{s.name}</span>
                  <span className="block text-sm text-slate-600">{s.text}</span>
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-slate-400 transition group-hover:text-orange-500" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── 10 Final call to action ───────────────────────────────────────────────────────────────────────────────────── */

function FinalCta() {
  return (
    <section className="relative overflow-hidden bg-brand-navy py-16 text-center text-white">
      <Skyline className="absolute inset-x-0 bottom-0 h-32 w-full text-white/[0.06]" />
      <div className="relative mx-auto max-w-3xl px-4 sm:px-6">
        <h2 className={H2}>Your Next Business Opportunity Starts Here</h2>
        <p className="mt-3 text-slate-300">Find work, find contractors and grow your network.</p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
          <Link href={JOIN} className={PRIMARY}>
            Join the Network for Free
          </Link>
          <Link href="/tenders" className={ON_DARK}>
            Explore Tenders
          </Link>
          <Link href="/contractors" className={ON_DARK}>
            Find Contractors
          </Link>
        </div>
      </div>
    </section>
  );
}
