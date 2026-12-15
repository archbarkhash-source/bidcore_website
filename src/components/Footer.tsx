import Link from "next/link";
import { PRODUCTS, signUpHref, FREE_TRIAL_OPEN, BIDCORE_LINKEDIN } from "@/lib/app-links";
import { SOLUTIONS } from "@/lib/solutions";
import { GUIDE_NAV } from "@/lib/guide-pages";

interface FooterLink {
  label: string;
  href: string;
  caption?: string; // a small caption with a thin rule above this link, to start a group inside the same list
}

const CONTACT_EMAIL_FALLBACK = "info@bidcore.in";

// BidcoreAI's own profiles (the same ones the BidcoreAI website links to).
const SOCIALS = [
  {
    label: "BidcoreAI on YouTube",
    href: "https://www.youtube.com/@bidcoreai",
    path: "M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8ZM9.6 15.6V8.4l6.2 3.6-6.2 3.6Z",
  },
  {
    label: "Bidcore on LinkedIn",
    href: BIDCORE_LINKEDIN,
    path: "M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.03-1.85-3.03-1.85 0-2.14 1.45-2.14 2.94v5.66H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.07 2.07 0 1 1 0-4.13 2.07 2.07 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45Z",
  },
  {
    label: "BidcoreAI on X",
    href: "https://x.com/BidcoreAI",
    path: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
  },
];

// Every link is a page that exists. There are no Privacy / Terms pages or social profiles on this site yet, so none is linked.
// Links that leave the site (the BidcoreAI sign-up, mailto) are plain anchors; the rest are client-side links.
const isExternal = (href: string) => href.startsWith("mailto:") || /^https?:\/\//.test(href);

export default function Footer() {
  const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL || CONTACT_EMAIL_FALLBACK;

  // Columns, with related lists kept together (the way large catalogues keep a long footer short): the tenders, the companies, all software with the solutions inside it, the guides,
  // and Support on the right.
  const columns: { title: string; links: FooterLink[] }[][] = [
    [
      {
        title: "Explore tenders",
        links: [
          { label: "Open tenders", href: "/tenders" },
          { label: "Tender award results", href: "/award-results" },
          { label: "Tender Connect", href: "/products/tender-connect" },
        ],
      },
    ],
    [
      {
        title: "Explore companies",
        links: [
          { label: "Find contractors", href: "/contractors" },
          { label: "Specialty contractors", href: "/specialty-contractors" },
          { label: "Consultants & PMC", href: "/contractors/consultants-pmc" },
          { label: "Architects", href: "/contractors/architects" },
          { label: "Suppliers", href: "/contractors/suppliers" },
          { label: "Professionals", href: "/professionals" },
          { label: "Equipment", href: "/equipment" },
          { label: "Add your company", href: "/add-company" },
        ],
      },
    ],
    [
      {
        title: "All software",
        links: [
          { label: "All products", href: "/products" },
          ...PRODUCTS.map((p) => ({ label: p.name, href: p.href })),
          { label: "Pricing", href: "/pricing" },
          { label: "Compare software", href: "/compare-takeoff-estimating-software" },
          ...(FREE_TRIAL_OPEN ? [{ label: "Start free trial", href: signUpHref("tender-connect") }] : []),
          { label: "Request a demo", href: "/request-demo" },
          { label: "Live demo", href: "/live-demo" },
          // the solutions are part of the same list: plain links after the software, set apart by a caption
          ...SOLUTIONS.map((x, i) => ({ label: x.name, href: `/solutions/${x.slug}`, ...(i === 0 ? { caption: "Solutions" } : {}) })),
        ],
      },
    ],
    [
      {
        title: "Guides",
        links: Object.entries(GUIDE_NAV).map(([slug, label]) => ({ label, href: `/software/${slug}` })),
      },
    ],
    [
      {
        title: "Support",
        links: [
          { label: "About us", href: "/about" },
          { label: "Help center", href: "/help" },
          { label: "FAQ", href: "/faq" },
          { label: "Contact us", href: `mailto:${contactEmail}` },
          // The BidcoreAI (India) Training Videos playlist on YouTube.
          { label: "Training videos", href: "https://www.youtube.com/playlist?list=PLNOjSgwlR1aM" },
        ],
      },
    ],
  ];

  const linkClass = "text-slate-600 hover:text-brand-accent hover:underline";

  const anchor = (l: FooterLink, className: string) =>
    isExternal(l.href) ? (
      <a href={l.href} className={className} {...(l.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {l.label}
      </a>
    ) : (
      <Link href={l.href} className={className}>
        {l.label}
      </Link>
    );

  return (
    <footer className="border-t border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link href="/" aria-label="BidcoreAI home" className="inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element -- plain img, matching the header logo */}
              <img src="/images/bidcoreai-logo.png" alt="BidcoreAI" width={395} height={100} className="h-7 w-auto rounded-md" />
            </Link>
            <p className="text-sm text-slate-500">AI-powered construction solutions on one platform.</p>
          </div>
          <ul className="flex items-center gap-2" aria-label="BidcoreAI on social media">
            {SOCIALS.map((so) => (
              <li key={so.label}>
                <a
                  href={so.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={so.label}
                  title={so.label}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-500 transition hover:border-brand-navy hover:text-brand-navy"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                    <path d={so.path} />
                  </svg>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {columns.map((col, i) => (
            <div key={i} className="space-y-8">
              {col.map((sec) => (
                <nav key={sec.title} aria-label={sec.title}>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">{sec.title}</h2>
                  <ul className="mt-3 space-y-2 text-sm">
                    {sec.links.map((l) => (
                      <li key={l.label} className={l.caption ? "!mt-5 border-t border-slate-200 pt-3" : undefined}>
                        {l.caption && <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">{l.caption}</span>}
                        {anchor(l, linkClass)}
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-slate-200">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-1 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:px-6">
          <span>© {new Date().getFullYear()} Bidcore. All rights reserved.</span>
          <a href={`mailto:${contactEmail}`} className="hover:text-brand-accent hover:underline">
            {contactEmail}
          </a>
        </div>
      </div>
    </footer>
  );
}
