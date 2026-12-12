import Link from "next/link";
import { BadgeCheck, Building2, ClipboardCheck, ListPlus, MapPin, Search, Send, ShieldCheck, Star } from "lucide-react";
import { db } from "@/lib/db";
import { TENDER_CONNECT_DEMO, signUpHref } from "@/lib/app-links";
import { getDirectoryCompany } from "@/lib/directory";
import { imageUrl } from "@/lib/company-profile-core";
import { typeLabel } from "@/lib/directory-core";

// Where "Invite on Tender Connect" lands. Invitations are sent from Tender Connect (desktop and web); this website has no way to send one, so the page shows how a contractor
// network is built there (find, prequalify, add to My directory and star, invite) and points to signing up for Tender Connect or requesting a demo.
const STEPS = [
  { icon: Search, title: "Find", text: "Search the Bidcore directory by trade, city or pincode and open the profiles that fit." },
  { icon: ClipboardCheck, title: "Prequalify", text: "Ask a company for its prequalification details: registrations, turnover, similar projects, references." },
  { icon: ListPlus, title: "Add to your directory", text: "Keep the contractors you trust in My directory in Tender Connect, with the trades they cover." },
  { icon: Star, title: "Mark your preferred", text: "Star the best ones. In Tender Connect, starred companies are listed first when you pick who to invite." },
];

export default async function SendBidInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ company?: string }>;
}) {
  const { company: companySlug } = await searchParams;
  // a company of the Bidcore directory (the list and company pages) or one of the seed listings
  const listed = companySlug ? await getDirectoryCompany(companySlug) : null;
  const directoryCompany = listed?.ok ? listed.data : null;
  const seedCompany = !directoryCompany && companySlug ? await db.company.findFirst({ where: { slug: companySlug, active: true }, select: { slug: true, name: true } }) : null;
  const name = directoryCompany?.name ?? seedCompany?.name ?? null;
  const logo = imageUrl(directoryCompany?.logo_id ?? null);
  const where = [directoryCompany?.city, directoryCompany?.state].filter(Boolean).join(", ");

  return (
    <div>
      <section className="bg-brand-navy text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element -- plain img, matching the product pages */}
            <img src="/images/bidcoreai-logo.png" alt="BidcoreAI" width={395} height={100} className="h-8 w-auto rounded-md" />
            <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-orange-400">Tender Connect</p>
            <h1 className="mt-2 text-3xl font-bold sm:text-5xl">Build your own network of qualified contractors</h1>
            <p className="mt-4 max-w-xl text-lg text-white/80">
              Find contractors on Tender Connect and use it to build your network: ask for their prequalification details, add the good ones to your own directory, star your favourites and invite them to bid.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={TENDER_CONNECT_DEMO} className="rounded-full bg-orange-500 px-7 py-3 text-sm font-semibold text-white transition hover:bg-orange-400">
                Request a demo
              </Link>
              <Link href={signUpHref("tender-connect", { intent: "publish" })} className="rounded-full border border-white/40 px-7 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
                Sign up to Tender Connect
              </Link>
            </div>
          </div>

          <div className="rounded-xl bg-white p-5 text-slate-900 shadow-xl">
            {name ? (
              <>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">You are looking at</p>
                <div className="mt-3 flex items-center gap-3">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-xl font-bold text-slate-500">
                    {/* eslint-disable-next-line @next/next/no-img-element -- served from this site's database */}
                    {logo ? <img src={logo} alt="" className="h-full w-full object-contain" /> : name.trim().charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold">{name}</p>
                    {directoryCompany?.type && <p className="text-sm text-slate-500">{typeLabel(directoryCompany.type)}</p>}
                    {where && (
                      <p className="flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3 w-3" aria-hidden /> {where}
                      </p>
                    )}
                  </div>
                </div>
                <p className="mt-4 text-sm text-slate-600">Invite this company to bid, ask for its prequalification details, add it to your directory and star it, all in Tender Connect.</p>
                <div className="mt-4 space-y-2">
                  <Link href={TENDER_CONNECT_DEMO} className="flex w-full items-center justify-center rounded-full bg-brand-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light">
                    Request a demo
                  </Link>
                  <Link href={signUpHref("tender-connect", { intent: "publish", ...(companySlug ? { company: companySlug } : {}) })} className="flex w-full items-center justify-center rounded-full border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:border-brand-navy">
                    Sign up to Tender Connect
                  </Link>
                </div>
                <Link href={`/contractor/${companySlug}`} className="mt-3 inline-block text-sm font-medium text-brand-accent hover:underline">
                  View the company profile
                </Link>
              </>
            ) : (
              <>
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <ShieldCheck className="h-5 w-5 text-orange-500" aria-hidden /> Prequalify before you invite
                </p>
                <p className="mt-2 text-sm text-slate-600">Open any company on Bidcore and choose <b>Invite on Tender Connect</b> to bring it here, then sign up or request a demo to invite it, prequalify it and add it to your directory.</p>
                <Link href="/contractors" className="mt-4 inline-block rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light">
                  Find contractors
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="text-center text-2xl font-bold text-brand-navy sm:text-3xl">Your contractor network, step by step</h2>
        <ol className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-500 text-white">
                <s.icon className="h-5 w-5" aria-hidden />
              </span>
              <p className="mt-4 text-xs font-bold text-slate-400">STEP {i + 1}</p>
              <h3 className="font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold text-brand-navy sm:text-3xl">One directory of contractors you trust</h2>
            <ul className="mt-5 space-y-3 text-slate-700">
              {[
                "The Bidcore network and your own My directory, side by side in Tender Connect",
                "Starred companies are listed first when you choose who to invite to a bid package",
                "Contractors answer and quote online, and you compare the quotes together",
              ].map((t) => (
                <li key={t} className="flex gap-2.5">
                  <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-orange-500" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-slate-500">
              Tender Connect works on the desktop and on the web, with one sign-in and one company account for both. Invitations are sent from Tender Connect, not from this website.{" "}
              <Link href="/workspace" className="font-medium text-brand-accent hover:underline">
                Open Tender Connect on the web
              </Link>
            </p>
          </div>

          {/* a drawing of the My directory list, with example names */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-md" aria-hidden>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <p className="text-sm font-semibold text-slate-900">My directory</p>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">Example</span>
            </div>
            <ul className="divide-y divide-slate-100">
              {[
                { n: "Your Electrical Contractor", t: "Electrical · Pune", on: true },
                { n: "Your Flooring Contractor", t: "Flooring · Mumbai", on: true },
                { n: "Your Waterproofing Contractor", t: "Waterproofing · Thane", on: false },
                { n: "Your MEP Contractor", t: "MEP · Delhi", on: false },
              ].map((r) => (
                <li key={r.n} className="flex items-center gap-3 py-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-md bg-slate-100 text-slate-500">
                    <Building2 className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900">{r.n}</span>
                    <span className="block text-xs text-slate-500">{r.t}</span>
                  </span>
                  <Star className={`h-5 w-5 ${r.on ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
                  <span className="rounded-full border border-orange-500 px-2.5 py-0.5 text-xs font-semibold text-orange-600">
                    <Send className="mr-1 inline h-3 w-3" />
                    Invite
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-brand-navy text-white">
        <div className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-6">
          <h2 className="text-2xl font-bold sm:text-3xl">See your contractor network in Tender Connect</h2>
          <p className="mt-2 text-white/80">We will show you how to find, prequalify, star and invite contractors for your own tenders.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href={TENDER_CONNECT_DEMO} className="rounded-full bg-orange-500 px-7 py-3 text-sm font-semibold text-white transition hover:bg-orange-400">
              Request a demo
            </Link>
            <Link href="/products/tender-connect" className="rounded-full border border-white/40 px-7 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
              About Tender Connect
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
