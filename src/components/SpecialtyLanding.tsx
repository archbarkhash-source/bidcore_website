import Link from "next/link";
import ContractorCards from "@/components/ContractorCards";
import JsonLd, { breadcrumbLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/bidcore-api";
import type { DirectoryCompany } from "@/lib/directory";
import type { TradeCity } from "@/lib/specialty";
import { SPECIALTY_PAGES, contractorsOf, phrase, specialtyFaqs, specialtyPath, specialtyText, type SpecialtyPage } from "@/lib/specialty-trades";

// A specialty trade page for the whole country or one city: what the trade is, the companies, the cities, related trades and the usual questions. Visitors see the contact masked,
// as everywhere on the public directory; the page is cached and the same for everyone.
export default function SpecialtyLanding({ page, city, items, total, cities, related }: { page: SpecialtyPage; city?: string; items: DirectoryCompany[]; total: number; cities: TradeCity[]; related: SpecialtyPage[] }) {
  const text = specialtyText(page, city);
  const faqs = specialtyFaqs(page, city);
  const path = specialtyPath(page, city ? cities.find((c) => c.city === city)?.slug : undefined);
  const browse = `/contractors?${new URLSearchParams({ trade: page.trade, ...(city ? { city } : {}) })}`;
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Specialty Contractors", path: "/specialty-contractors" },
    { name: contractorsOf(page), path: specialtyPath(page) },
    ...(city ? [{ name: city, path }] : []),
  ];
  const ld = [
    breadcrumbLd(SITE_URL, crumbs),
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: text.heading,
      description: text.description,
      url: `${SITE_URL}${path}`,
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: total,
        itemListElement: items.map((c, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/contractor/${c.slug}`, name: c.name })),
      },
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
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
          List your {phrase(page)} company free
        </Link>
        <Link href={browse} className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-800 hover:border-brand-navy">
          Search and filter all {phrase(page)} companies
        </Link>
      </div>

      <section className="mt-8" aria-labelledby="companies">
        <h2 id="companies" className="text-xl font-semibold text-slate-900">
          {total > 0 ? `${total} ${phrase(page)} ${total === 1 ? "company" : "companies"} ${city ? `in ${city}` : "in India"}` : `${contractorsOf(page)} ${city ? `in ${city}` : "in India"}`}
        </h2>
        {items.length > 0 ? (
          <>
            <ContractorCards items={items} member={false} />
            {total > items.length && (
              <p className="mt-4">
                <Link href={browse} className="font-semibold text-brand-accent hover:underline">
                  See all {total} {phrase(page)} companies
                </Link>
              </p>
            )}
            <p className="mt-3 text-xs text-slate-500">Contact details are shown to signed-in members. Open a company to see its profile.</p>
          </>
        ) : (
          <p className="mt-3 rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-600">
            No {phrase(page)} company is listed here yet.{" "}
            <Link href="/add-company" className="font-semibold text-brand-accent hover:underline">
              Add yours, it is free
            </Link>
            .
          </p>
        )}
      </section>

      {cities.length > 0 && (
        <section className="mt-10" aria-labelledby="cities">
          <h2 id="cities" className="text-xl font-semibold text-slate-900">
            {contractorsOf(page)} by city
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {cities.slice(0, 40).map((c) => (
              <li key={c.slug}>
                <Link href={specialtyPath(page, c.slug)} className="inline-block rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm text-slate-700 hover:border-brand-navy hover:text-brand-navy">
                  {page.name} contractors in {c.city}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10" aria-labelledby="faq">
        <h2 id="faq" className="text-xl font-semibold text-slate-900">
          Questions about {phrase(page)} contractors
        </h2>
        <dl className="mt-3 space-y-4">
          {faqs.map((f) => (
            <div key={f.q} className="rounded-lg border border-slate-200 bg-white p-4">
              <dt className="font-semibold text-slate-900">{f.q}</dt>
              <dd className="mt-1 text-sm text-slate-600">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      {related.length > 0 && (
        <section className="mt-10" aria-labelledby="related">
          <h2 id="related" className="text-xl font-semibold text-slate-900">
            Other specialty contractors
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={specialtyPath(r)} className="inline-block rounded-full bg-slate-100 px-4 py-1.5 text-sm text-slate-700 hover:bg-slate-200">
                  {contractorsOf(r)}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/specialty-contractors" className="inline-block rounded-full px-4 py-1.5 text-sm font-semibold text-brand-accent hover:underline">
                All specialty trades
              </Link>
            </li>
          </ul>
        </section>
      )}
    </div>
  );
}

/** The trades shown as "other": the neighbours in the list first, so each page links to a few others and every trade is linked from somewhere. */
export function relatedTo(page: SpecialtyPage, n = 8): SpecialtyPage[] {
  const i = SPECIALTY_PAGES.findIndex((p) => p.slug === page.slug);
  return Array.from({ length: Math.min(n, SPECIALTY_PAGES.length - 1) }, (_, k) => SPECIALTY_PAGES[(i + 1 + k) % SPECIALTY_PAGES.length]);
}
