import type { Metadata } from "next";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Toaster from "@/components/Toaster";
import { Suspense } from "react";
import Breadcrumbs from "@/components/Breadcrumbs";
import { CONTRACTOR_CATEGORIES } from "@/lib/contractor-categories";
import { PRODUCTS } from "@/lib/app-links";
import { SOLUTIONS } from "@/lib/solutions";
import { GUIDE_NAV } from "@/lib/guide-pages";
import JsonLd from "@/components/JsonLd";
import AttributionCapture from "@/components/AttributionCapture";
import { SITE_URL } from "@/lib/bidcore-api";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Bidcore: Construction Tender, Estimation and Project Software for Contractors",
  description:
    "BidcoreAI helps EPC contractors, builders and subcontractors find tenders, estimate, manage projects and find suppliers and vendors.",
  applicationName: "Bidcore",
  openGraph: { type: "website", siteName: "Bidcore", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  icons: {
    icon: { url: "/images/favicon.png", type: "image/png" },
  },
};

// Who the site belongs to, for search engines (Organization + WebSite). Nothing here is a claim about size, ratings or prices.
const ORGANIZATION = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Bidcore",
    alternateName: ["Bidcore.in", "BidcoreAI"],
    url: SITE_URL,
    logo: `${SITE_URL}/images/bidcoreai-logo.png`,
    email: "info@bidcore.in",
    sameAs: ["https://www.youtube.com/@bidcoreai", "https://www.linkedin.com/company/bidcoreai", "https://x.com/BidcoreAI"],
  },
  { "@context": "https://schema.org", "@type": "WebSite", name: "Bidcore", alternateName: ["Bidcore.in", "BidcoreAI"], url: SITE_URL, inLanguage: "en-IN" },
];

// Names for the path at the top of each page, where the address alone would read badly.
const PATH_LABELS: Record<string, string> = {
  "/about": "About Us",
  "/faq": "FAQ",
  "/help": "Help Center",
  "/contractors": "Contractors & Professionals",
  "/specialty-contractors": "Specialty Contractors",
  "/award-results": "Tender Award Results",
  "/add-company": "Add your company",
  "/free-listing": "Free Listing",
  "/my-company": "My Company",
  "/request-demo": "Request a Demo",
  "/live-demo": "Live Demo",
  "/admin": "Admin",
  ...Object.fromEntries(CONTRACTOR_CATEGORIES.map((c) => [`/contractors/${c.slug}`, c.title])),
  ...Object.fromEntries(PRODUCTS.map((p) => [p.href, p.name])),
  ...Object.fromEntries(SOLUTIONS.map((x) => [`/solutions/${x.slug}`, x.name])),
  ...Object.fromEntries(Object.entries(GUIDE_NAV).map(([slug, label]) => [`/software/${slug}`, label])),
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <JsonLd data={ORGANIZATION} />
        <Header />
        <main className="flex-1">
          <Suspense fallback={null}>
            <Breadcrumbs labels={PATH_LABELS} />
          </Suspense>
          {children}
        </main>
        <Footer />
        <Toaster />
        <AttributionCapture />
        {/* Vercel Web Analytics: page views and visitors, no cookies. Free on the Hobby plan up to 50,000 events a month; collection pauses at the limit, nothing is billed. */}
        <Analytics />
      </body>
    </html>
  );
}
