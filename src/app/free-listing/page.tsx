import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import {
  Blocks,
  BrickWall,
  Building,
  Building2,
  ClipboardList,
  Compass,
  DraftingCompass,
  HardHat,
  Images,
  LayoutGrid,
  Mail,
  MapPin,
  PaintRoller,
  Search,
  ShowerHead,
  Sofa,
  Truck,
  Zap,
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
  { label: "Electrical", type: "Electrical Contractor", icon: Zap },
  { label: "Plumbing", type: "Plumbing Contractor", icon: ShowerHead },
  { label: "Interiors", type: "Interior Contractor", icon: Sofa },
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
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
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
        <ol className="mx-auto grid max-w-5xl gap-6 px-4 py-12 sm:grid-cols-3 sm:px-6">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-xl border border-slate-200 bg-white p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-accent text-sm font-bold text-white">{i + 1}</span>
              <h3 className="mt-3 font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
