import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { BadgeCheck, BarChart3, Building2, ClipboardCheck, ExternalLink, FileText, Plus, Star, Trophy, Users } from "lucide-react";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import AdminLogin from "@/components/admin/AdminLogin";
import AdminTabs from "@/components/admin/AdminTabs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Website admin", robots: { index: false, follow: false } };

const SECTIONS = [
  { href: "/admin/acquisition", icon: BarChart3, title: "Acquisition dashboard", text: "How many joined and added a profile today, on the website and Tender Connect, and through which channel, with KPIs." },
  { href: "/admin/outreach", icon: BarChart3, title: "Outreach", text: "Ready-to-send WhatsApp, LinkedIn and e-mail messages and tracked links to share the free listing." },
  { href: "/admin/companies", icon: Building2, title: "Companies and suppliers", text: "Add companies, their logo, keywords, business details, products and rates. Hide a listing." },
  { href: "/admin/profiles", icon: ClipboardCheck, title: "Profile completion", text: "See each company's profile completion %, e-mail companies to finish their profile, and invite new companies to Tender Connect." },
  { href: "/admin/verification", icon: BadgeCheck, title: "Company verification", text: "Check a company's details and give it the Verified badge, or take the badge away." },
  { href: "/admin/contact-verification", icon: BadgeCheck, title: "Contact verification", text: "Usage of the free e-mail and WhatsApp checks, mobile numbers waiting for a check by phone, and the latest verification activity." },
  { href: "/admin/seo", icon: BarChart3, title: "SEO pages", text: "The state, city and trade pages made from the directory for search engines: coverage, pages with too few companies, duplicate titles and the sitemap." },
  { href: "/admin/reviews", icon: Star, title: "Reviews", text: "Read the star ratings and comments members give companies, hide a review that is abusive or not genuine, or delete it." },
  { href: "/admin/tender-connect-users", icon: Users, title: "Tender Connect users", text: "See every company using Tender Connect, a free trial included, and link it to its company profile for the badge." },
  { href: "/admin/awards", icon: Trophy, title: "Tender award results", text: "Publish who won a government tender and for how much, so contractors can see real award values and winners." },
  { href: "/admin/tenders", icon: FileText, title: "Tenders", text: "Add, edit, withdraw, restore or delete tenders and set whom to contact." },
];

// the two things the admin adds most often, one click from the front door
const QUICK = [
  { href: "/admin/companies#add", label: "Add a company profile" },
  { href: "/admin/tenders", label: "Add a tender" },
];

const SITE = [
  { href: "/contractors", label: "Company directory" },
  { href: "/free-listing", label: "Free Listing page" },
  { href: "/tenders", label: "Tenders page" },
];

// The website admin's front door: the sign-in, then the admin's sections. Without the admin settings on the live host there is no such page.
export default async function AdminHomePage() {
  const configured = adminConfigured();
  if (!configured && process.env.NODE_ENV === "production") notFound();
  const signedIn = configured && isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Website admin</h1>
      {!configured ? (
        // Shown only while developing on your own computer, so that a missing setting is not mistaken for a missing page.
        <div className="mt-6 max-w-xl rounded-lg border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
          <p className="font-semibold">The admin password is not set on this computer.</p>
          <p className="mt-2">
            In a terminal in the website folder, run <code className="rounded bg-white px-1.5 py-0.5">npm run admin:password -- --local</code>, choose a password, then reload this page.
          </p>
        </div>
      ) : signedIn ? (
        <>
          <AdminTabs current="/admin" />
          <ul className="mt-6 flex flex-wrap gap-3">
            {QUICK.map((q) => (
              <li key={q.href}>
                <Link href={q.href} className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700">
                  <Plus className="h-4 w-4" aria-hidden />
                  {q.label}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {SECTIONS.map(({ href, icon: Icon, title, text }) => (
              <li key={href}>
                <Link href={href} className="block h-full rounded-lg border border-slate-200 bg-white p-5 hover:border-slate-900">
                  <Icon className="h-6 w-6 text-slate-900" aria-hidden />
                  <h2 className="mt-3 text-base font-semibold text-slate-900">{title}</h2>
                  <p className="mt-1 text-sm text-slate-600">{text}</p>
                </Link>
              </li>
            ))}
          </ul>
          <h2 className="mt-8 text-sm font-semibold text-slate-900">View the website</h2>
          <ul className="mt-2 flex flex-wrap gap-3">
            {SITE.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:border-slate-900">
                  {s.label}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}
