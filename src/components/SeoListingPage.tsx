import Link from "next/link";
import ContractorCards from "@/components/ContractorCards";
import JsonLd, { breadcrumbLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/bidcore-api";
import type { DirectoryCompany } from "@/lib/directory";
import type { PageText } from "@/lib/seo-listing-core";

export interface LinkGroup { title: string; links: { href: string; label: string; n?: number }[] }

// A search-result page for search engines and for people who arrive from one: the companies first, then how they divide by type and trade, nearby places and the usual
// questions, all from the directory's own numbers (see seo-listing-core.ts). Visitors see contact details masked, as on every public directory page.
export default function SeoListingPage({ crumbs, path, text, items, total, browseHref, groups, listed }: {
  crumbs: { name: string; path: string }[];
  path: string;
  text: PageText;
  items: DirectoryCompany[];
  total: number;
  browseHref: string;
  groups: LinkGroup[];
  listed: string;
}) {
  const ld = [
    breadcrumbLd(SITE_URL, crumbs),
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: text.heading,
      description: text.description,
      url: `${SITE_URL}${path}`,
      isPartOf: { "@type": "WebSite", name: "Bidcore", url: SITE_URL },
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: total,
        itemListElement: items.map((c, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/contractor/${c.slug}`, name: c.name })),
      },
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: text.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ];
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:max-w-6xl">
      <JsonLd data={ld} />
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
        {crumbs.map((c, i) => (
          <span key={c.path}>
            {i > 0 && " > "}
            {i < crumbs.length - 1 ? (
              <Link href={c.path} className="hover:text-brand-accent">
                {c.name}
              </Link>
            ) : (
              <span className="text-slate-800">{c.name}</span>
            )}
          </span>
        ))}
      </nav>

      <h1 className="mt-3 text-3xl font-bold text-brand-navy sm:text-4xl">{text.heading}</h1>
      <p className="mt-3 max-w-3xl text-slate-600">{text.intro}</p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Link href="/add-company" className="rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light">
          List your company free
        </Link>
        <Link href={browseHref} className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-800 hover:border-brand-navy">
          Search and filter these companies
        </Link>
        <Link href="/contractors/match" className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-800 hover:border-brand-navy">
          Match companies to your tender
        </Link>
      </div>

      <section className="mt-8" aria-labelledby="companies">
        <h2 id="companies" className="text-xl font-semibold text-slate-900">
          {listed}
        </h2>
        <ContractorCards items={items} member={false} />
        {total > items.length && (
          <p className="mt-4">
            <Link href={browseHref} className="font-semibold text-brand-accent hover:underline">
              See all {total} companies
            </Link>
          </p>
        )}
        <p className="mt-3 text-xs text-slate-500">Contact details are shown to signed-in members. Open a company to see its profile.</p>
      </section>

      {groups
        .filter((g) => g.links.length > 0)
        .map((g, i) => (
          <section key={g.title} className="mt-10" aria-labelledby={`g${i}`}>
            <h2 id={`g${i}`} className="text-xl font-semibold text-slate-900">
              {g.title}
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="inline-block rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm text-slate-700 hover:border-brand-navy hover:text-brand-navy">
                    {l.label}
                    {l.n != null ? <span className="ml-1.5 text-slate-400">{l.n}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}

      <section className="mt-10" aria-labelledby="faq">
        <h2 id="faq" className="text-xl font-semibold text-slate-900">
          Questions people ask
        </h2>
        <dl className="mt-3 space-y-4">
          {text.faqs.map((f) => (
            <div key={f.q} className="rounded-lg border border-slate-200 bg-white p-4">
              <dt className="font-semibold text-slate-900">{f.q}</dt>
              <dd className="mt-1 text-sm text-slate-600">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
