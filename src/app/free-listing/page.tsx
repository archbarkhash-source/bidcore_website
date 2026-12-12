import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import {
  Blocks,
  BrickWall,
  Building,
  Building2,
  Check,
  ChevronRight,
  ClipboardList,
  Compass,
  DraftingCompass,
  HardHat,
  Images,
  LayoutGrid,
  Mail,
  MapPin,
  PaintRoller,
  ShieldCheck,
  Search,
  Truck,
  Wrench,
} from "lucide-react";
import FreeListingStart from "@/components/FreeListingStart";
import { db } from "@/lib/db";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Free business listing for contractors and suppliers | Bidcore",
  description: "List your construction business on Bidcore.in free: logo, search keywords, products and rates, and enquiries by email.",
  alternates: { canonical: "/free-listing" },
};

// Everything promised on this page is something the site does. No lead counts, ratings, member numbers or ranking are claimed.
const BENEFITS = [
  { icon: Search, title: "Be found", text: "People search by city, keyword and product." },
  { icon: Images, title: "Show your work", text: "Logo, products and services with pictures and rates." },
  { icon: Mail, title: "Get enquiries", text: "Signed-in members enquire; it reaches your email." },
];

const CATEGORIES = [
  { label: "Civil contractors", type: "Civil Contractor", icon: HardHat },
  { label: "Builders", type: "Building Contractor", icon: Building2 },
  { label: "EPC contractors", type: "EPC Contractor", icon: Blocks },
  { label: "Specialty contractors", type: "Specialty Contractor", icon: Wrench },
  { label: "Architects", type: "Architect", icon: DraftingCompass },
  { label: "PMC", type: "PMC", icon: ClipboardList },
  { label: "Consultants", type: "Construction Consultant", icon: Compass },
  { label: "Developers", type: "Real Estate Developer", icon: Building },
  { label: "Building materials", type: "Building Material Supplier", icon: BrickWall },
  { label: "Tiles and flooring", type: "Tiles & Flooring Supplier", icon: LayoutGrid },
  { label: "Paints and coatings", type: "Paints & Coatings Supplier", icon: PaintRoller },
  { label: "Ready-mix concrete", type: "Ready-Mix Concrete Supplier", icon: Truck },
];

const STEPS = [
  { title: "Verify your email", text: "We send a one-time code." },
  { title: "Add your company", text: "Name, type, city and contact person." },
  { title: "Complete your profile", text: "Logo, keywords, business details, products and rates." },
];

// Small pictures for the three steps, drawn with markup (no files). The digits and names are only examples.
function CodeArt() {
  return (
    <div className="w-full max-w-[15rem] rounded-lg bg-white p-4 shadow-md ring-1 ring-slate-200" aria-hidden>
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-500 text-white">
          <Mail className="h-3.5 w-3.5" />
        </span>
        Your one-time code
      </div>
      <div className="mt-3 flex gap-1.5">
        {["4", "8", "2", "9", "1", "7"].map((d, n) => (
          <span key={n} className="flex h-9 w-full items-center justify-center rounded-md border border-slate-300 bg-slate-50 text-base font-bold text-slate-800">
            {d}
          </span>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <ShieldCheck className="h-4 w-4" /> Email verified
      </p>
    </div>
  );
}

function CompanyArt() {
  return (
    <div className="w-full max-w-[15rem] space-y-2.5 rounded-lg bg-white p-4 shadow-md ring-1 ring-slate-200" aria-hidden>
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-500 text-white">
          <Building2 className="h-3.5 w-3.5" />
        </span>
        Your company
      </div>
      <div className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700">Your Company Pvt Ltd</div>
      <div className="flex gap-2">
        <span className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700">EPC Contractor</span>
        <span className="flex flex-1 items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700">
          <MapPin className="h-3 w-3 text-orange-500" /> Mumbai
        </span>
      </div>
      <div className="h-1.5 w-2/3 rounded-full bg-slate-200" />
    </div>
  );
}

function ProfileArt() {
  return (
    <div className="w-full max-w-[15rem] overflow-hidden rounded-lg bg-white shadow-md ring-1 ring-slate-200" aria-hidden>
      <div className="h-12 bg-gradient-to-r from-slate-800 to-slate-600" />
      <div className="px-4 pb-4">
        <div className="-mt-5 flex items-end gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-md border-2 border-white bg-orange-500 text-sm font-bold text-white">Y</span>
          <span className="pb-0.5 text-xs font-semibold text-slate-800">Your Company</span>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {["Epoxy", "MEP", "Flooring"].map((k) => (
            <span key={k} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
              {k}
            </span>
          ))}
        </div>
        <ul className="mt-2.5 space-y-1 text-[11px] text-slate-600">
          {["Logo and cover picture", "Products with rates", "Business details"].map((x) => (
            <li key={x} className="flex items-center gap-1.5">
              <Check className="h-3 w-3 text-emerald-600" /> {x}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default async function FreeListingPage() {
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  const added = userId ? Boolean(await db.memberCompany.findUnique({ where: { userId }, select: { userId: true } }).catch(() => null)) : false;
  return (
    <div>
      <section className="bg-slate-50">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2">
          <div>
            <h1 className="text-4xl font-extrabold leading-tight text-brand-navy sm:text-6xl">
              Grow
              <br />
              your business
            </h1>
            <p className="mt-4 text-lg text-slate-600">List your construction business on Bidcore.in. The listing is free.</p>
            <div className="mt-6">
              {added ? (
                <Link href="/my-company" className="inline-block rounded-full bg-brand-accent px-7 py-3 text-sm font-semibold text-white hover:bg-brand-accent-light">
                  View my company profile
                </Link>
              ) : (
                <>
                  <FreeListingStart />
                  <p className="mt-2 text-xs text-slate-500">No payment and no credit card. We verify your email with a code.</p>
                </>
              )}
            </div>
            <ul className="mt-8 grid gap-4 sm:grid-cols-3">
              {BENEFITS.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm">
                    <Icon className="h-5 w-5 text-brand-accent" aria-hidden />
                  </span>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{title}</p>
                  <p className="text-sm text-slate-600">{text}</p>
                </li>
              ))}
            </ul>
          </div>

          {/* An illustration of a profile, labelled as an example: no real company, rating or number. */}
          <figure className="relative mx-auto w-full max-w-md pb-24">
            <Image src="/images/photos/engineers-with-plans.webp" alt="Engineers reviewing construction plans on site" width={800} height={600} priority className="aspect-[4/3] w-full rounded-2xl object-cover" />
            <div aria-hidden className="absolute -top-3 right-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600">
                <Mail className="h-4 w-4 text-white" />
              </span>
              <span className="text-xs">
                <span className="block font-semibold text-slate-900">New enquiry</span>
                <span className="text-slate-500">2,000 sq.ft epoxy flooring</span>
              </span>
            </div>
            <div className="absolute bottom-0 left-3 right-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-white">YC</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">Your company name</p>
                  <p className="flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3 w-3" aria-hidden />
                    Your city · covers up to 50 km
                  </p>
                </div>
                <span aria-hidden className="rounded-md bg-brand-accent px-3 py-1.5 text-xs font-semibold text-white">
                  Enquire now
                </span>
              </div>
              <p className="mt-3 flex flex-wrap gap-1.5 text-xs text-slate-600">
                {["Flooring contractor", "Epoxy", "Vinyl"].map((k) => (
                  <span key={k} className="rounded-full border border-slate-200 px-2 py-0.5">
                    {k}
                  </span>
                ))}
              </p>
            </div>
            <figcaption className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-slate-700">Example profile</figcaption>
          </figure>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <h2 className="text-center text-2xl font-bold text-brand-navy">For every construction business</h2>
        <p className="mt-1 text-center text-sm text-slate-500">Choose yours to start.</p>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {CATEGORIES.map(({ label, type, icon: Icon }) => (
            <li key={type}>
              <Link
                href={added ? "/my-company" : `/add-company?type=${encodeURIComponent(type)}`}
                className="flex h-full flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white px-2 py-5 text-center text-sm text-slate-700 transition hover:border-brand-accent hover:shadow-md"
              >
                <Icon className="h-7 w-7 text-brand-accent" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
          <h2 className="text-center text-2xl font-bold text-brand-navy">Listed in three steps</h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex h-44 items-center justify-center bg-gradient-to-br from-orange-50 to-slate-100 px-4">{[<CodeArt key="a" />, <CompanyArt key="b" />, <ProfileArt key="c" />][i]}</div>
                <div className="flex-1 p-5">
                  <p className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-500 text-sm font-bold text-white">{i + 1}</span>
                    <span className="font-semibold text-slate-900">{s.title}</span>
                  </p>
                  <p className="mt-2 text-sm text-slate-600">{s.text}</p>
                </div>
                {i < STEPS.length - 1 && (
                  <span className="absolute -right-4 top-20 z-10 hidden h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-orange-500 shadow sm:flex" aria-hidden>
                    <ChevronRight className="h-4 w-4" />
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
