import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Globe, MapPin } from "lucide-react";
import DirectoryContact from "@/components/DirectoryContact";
import CoverSlideshow from "@/components/CoverSlideshow";
import BusinessDetailsSection from "@/components/BusinessDetailsSection";
import CompanyReviews from "@/components/CompanyReviews";
import EnquireButton from "@/components/EnquireButton";
import Stars from "@/components/Stars";
import OpenInTenderConnect from "@/components/OpenInTenderConnect";
import VerifiedBadge from "@/components/VerifiedBadge";
import TenderConnectBadge from "@/components/TenderConnectBadge";
import TenderConnectAction from "@/components/TenderConnectAction";
import ShareTender from "@/components/ShareTender";
import KeywordLinks from "@/components/KeywordLinks";
import { getDirectoryBusiness, getDirectoryCompany, getDirectoryProducts, getDirectoryProjects, relatedKeywords } from "@/lib/directory";
import { pagesOfCompany } from "@/lib/seo-directory";
import { imageUrl, rateText } from "@/lib/company-profile-core";
import { typeLabel } from "@/lib/directory-core";
import { companyJsonLd, seoOf } from "@/lib/company-seo";
import { SITE_URL } from "@/lib/bidcore-api";
import { summaryFor } from "@/lib/reviews";
import { awardsOfCompany } from "@/lib/awards";
import { awardValueText } from "@/lib/awards-core";

const card = "scroll-mt-44 rounded-lg border border-slate-200 bg-white p-5";

// A Bidcore directory company, laid out as a profile: cover picture, logo and name, then About, Projects, Business, Services and Areas, with the contact beside it.
// The public page never carries real contact details: the contact arrives masked and is opened by a signed-in member (DirectoryContact).
// `preview` is the admin's view of a company that is not public yet (a draft): hidden companies are read too, the contact and enquiry buttons are switched off, and `banner` says so.
export default async function CompanyPageView({ slug, preview = false, banner }: { slug: string; preview?: boolean; banner?: ReactNode }) {
  const res = await getDirectoryCompany(slug, preview);
  if (!res.ok) notFound();
  const c = res.data;
  const [products, projects, business, rating, awards] = await Promise.all([getDirectoryProducts(slug, preview), getDirectoryProjects(slug, preview), getDirectoryBusiness(slug, preview), summaryFor(slug), awardsOfCompany(slug)]);
  const unique = (list: (string | null)[], taken: string[] = []) => {
    const seen = new Set(taken.map((t) => t.toLowerCase()));
    return list.filter((k): k is string => !!k && !seen.has(k.toLowerCase()) && !!seen.add(k.toLowerCase()));
  };
  const kind = typeLabel(c.type);
  const listedIn = unique([c.type, ...c.keywords, ...c.trades]);
  const related = unique(c.type && c.city ? await relatedKeywords(slug, c.type, c.city) : [], listedIn);
  // the directory pages this company belongs on (its city, its state, its trades), so every profile links into them
  const places = preview ? [] : await pagesOfCompany(c).catch(() => []);
  const search = (params: Record<string, string>) => `/contractors?${new URLSearchParams(params)}`;
  const where = [c.city, c.state].filter(Boolean).join(", ");
  // every company page has the same tabs, so a visitor always finds the same places; a part the company has not filled in says so
  const tabs = [
    ["about", "About Us"],
    ["projects", projects.length ? `Projects (${projects.length})` : "Projects"],
    ["business", "Business"],
    ["services", "Services"],
    ["areas", "Areas"],
    ["credentials", "Credentials"],
    ["reviews", rating.count ? `Reviews (${rating.count})` : "Reviews"],
  ];
  const noBusiness = { summary: null, project_min: null, project_max: null, address: null, established: null, employees: null, turnover: null, gstin: null, udyam: null, payment_modes: [], property_types: [] };
  const credentials = [
    ["GSTIN", business?.gstin],
    ["Udyam registration", business?.udyam],
    ["Year of establishment", business?.established ? String(business.established) : null],
  ].filter((r): r is [string, string] => Boolean(r[1]));
  const logo = imageUrl(c.logo_id);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {!preview && companyJsonLd(seoOf(c), SITE_URL).map((ld, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />)}
      {banner}
      <nav className="text-sm text-slate-500" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-brand-accent">
          Home
        </Link>{" "}
        &gt;{" "}
        <Link href="/contractors" className="hover:text-brand-accent">
          Contractors &amp; Professionals
        </Link>{" "}
        &gt;{" "}
        {c.city && (
          <>
            <Link href={search({ city: c.city })} className="hover:text-brand-accent">
              {c.city}
            </Link>{" "}
            &gt;{" "}
          </>
        )}
        {c.city && c.type && (
          <>
            <Link href={search({ city: c.city, type: c.type })} className="hover:text-brand-accent">
              {kind} in {c.city}
            </Link>{" "}
            &gt;{" "}
          </>
        )}
        <span className="text-slate-800">{c.name}</span>
      </nav>

      {/* The cover picture; without one, a plain band so the page keeps its shape. */}
      <CoverSlideshow images={c.cover_ids.map((id) => imageUrl(id)!).filter(Boolean)} alt={`${c.name} cover`} className="mt-4 h-40 rounded-xl sm:h-64" />

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div>
          <div className="flex items-start gap-4">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- served from this site's database
              <img src={logo} alt={`${c.name} logo`} className="h-24 w-24 shrink-0 rounded-lg border border-slate-200 bg-white object-contain sm:h-28 sm:w-28" />
            ) : (
              <div aria-hidden className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-3xl font-bold text-white sm:h-28 sm:w-28">
                {c.name.trim().charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">
                {c.name}
                {c.verified && <VerifiedBadge className="ml-2 align-middle" />}
                {c.tcUser && <TenderConnectBadge className="ml-1.5 align-middle" />}
              </h1>
              {rating.count > 0 && (
                <a href="#reviews" className="mt-1 inline-flex items-center gap-1.5 text-sm text-slate-700 hover:text-brand-accent">
                  <Stars value={rating.average} />
                  <span className="font-semibold">{rating.average.toFixed(1)}</span>
                  <span className="text-slate-500">
                    ({rating.count} {rating.count === 1 ? "review" : "reviews"})
                  </span>
                </a>
              )}
              {c.type && <p className="mt-1 text-slate-600">{[kind, ...c.trades.slice(0, 3)].join(" · ")}</p>}
              {where && (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                  <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                  {where}
                  {c.pincode && <span>· PIN {c.pincode}</span>}
                </p>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {c.website && (
              <a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-brand-navy">
                <Globe className="h-4 w-4" aria-hidden />
                Website
              </a>
            )}
            <ShareTender url={`${SITE_URL}/contractor/${slug}`} title={c.name} compact />
          </div>

          <nav aria-label="On this page" className="sticky top-[7.1rem] z-30 -mx-1 mt-6 flex gap-5 overflow-x-auto overflow-y-hidden border-b border-slate-200 bg-background px-1 pt-2 text-sm font-medium text-slate-600">
            {tabs.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="-mb-px whitespace-nowrap border-b-2 border-transparent pb-2 hover:border-slate-900 hover:text-slate-900">
                {label}
              </a>
            ))}
          </nav>

          <section id="about" className={`${card} mt-6`}>
            <h2 className="text-lg font-semibold text-slate-900">About {c.name}</h2>
            <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{business?.summary ?? `Listed on Bidcore as ${kind || "a company"}${where ? ` in ${where}` : ""}.`}</p>
            {(c.trades.length > 0 || c.keywords.length > 0) && (
              <>
                <h3 className="mt-4 text-sm font-semibold text-slate-900">Specialties</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {unique([...c.trades, ...c.keywords]).map((k) => (
                    <li key={k} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
                      {k}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section id="projects" className={`${card} mt-6`}>
            <h2 className="text-lg font-semibold text-slate-900">{projects.length > 0 ? `${projects.length} ${projects.length === 1 ? "Project" : "Projects"}` : "Projects"}</h2>
            {projects.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">This company has not added projects yet.</p>
            ) : (
              <>
              <ul className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {projects.map((p) => (
                  <li key={p.id} className="overflow-hidden rounded-lg border border-slate-200">
                    {p.image_id && (
                      // eslint-disable-next-line @next/next/no-img-element -- served from this site's database
                      <img src={imageUrl(p.image_id)!} alt={p.title} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                    )}
                    <div className="p-3">
                      <p className="text-sm font-semibold text-slate-900">{p.title}</p>
                      {p.client && <p className="text-xs text-slate-600">Client: {p.client}</p>}
                      {(p.location || p.year) && <p className="text-xs text-slate-500">{[p.location, p.year].filter(Boolean).join(" · ")}</p>}
                      {p.description && <p className="mt-1 text-xs text-slate-600">{p.description}</p>}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-slate-400">Projects are described by the company.</p>
              </>
            )}
          </section>

          <BusinessDetailsSection details={business ?? noBusiness} hideSummary hideRegistrations place={{ city: c.city, state: c.state, pincode: c.pincode }} />

          <section id="services" className={`${card} mt-6`}>
            <h2 className="text-lg font-semibold text-slate-900">Products and services</h2>
            {products.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">This company has not listed products or services yet.</p>
            ) : (
              <>
              <ul className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3">
                {products.map((p) => (
                  <li key={p.id} className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
                    {p.image_id && (
                      // eslint-disable-next-line @next/next/no-img-element -- served from this site's database
                      <img src={imageUrl(p.image_id)!} alt={p.name} loading="lazy" className="aspect-square w-full object-cover" />
                    )}
                    <div className="flex-1 p-3">
                      <p className="text-sm font-semibold text-slate-900">{p.name}</p>
                      <p className="mt-1 text-sm font-medium text-brand-navy">{rateText(p)}</p>
                      {p.description && <p className="mt-1 text-xs text-slate-500">{p.description}</p>}
                      {p.keywords && p.keywords.length > 0 && (
                        <ul className="mt-2 flex flex-wrap gap-1">
                          {p.keywords.map((k) => (
                            <li key={k} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                              {k}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    {c.can_enquire && (
                      <div className="px-3 pb-3">
                        <EnquireButton slug={slug} company={c.name} productId={p.id} productName={p.name} className="w-full rounded-md bg-brand-accent px-3 py-2 text-sm font-semibold text-white hover:bg-brand-accent-light" />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-slate-400">Rates are as the company or Bidcore entered them. Confirm the price, taxes and delivery before you order.</p>
              </>
            )}
          </section>

          <section id="areas" className={`${card} mt-6`}>
            <h2 className="text-lg font-semibold text-slate-900">Areas</h2>
            {!where && !c.radius_km && <p className="mt-2 text-sm text-slate-500">This company has not given the areas it works in yet.</p>}
            <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-3">
                {where && (
                  <div>
                    <dt className="text-xs text-slate-500">Based in</dt>
                    <dd className="mt-1 text-slate-900">
                      {where}
                      {c.pincode && ` ${c.pincode}`}
                    </dd>
                  </div>
                )}
                {c.radius_km && (
                  <div>
                    <dt className="text-xs text-slate-500">Covers up to</dt>
                    <dd className="mt-1 text-slate-900">{c.radius_km} km</dd>
                  </div>
                )}
              </dl>
              {c.city && (
                <Link href={search({ city: c.city })} className="mt-3 inline-block text-sm font-medium text-brand-accent hover:underline">
                  See other companies in {c.city}
                </Link>
              )}
          </section>

          <section id="credentials" className={`${card} mt-6`}>
            <h2 className="text-lg font-semibold text-slate-900">Credentials</h2>
            {credentials.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">This company has not added its registration details yet.</p>
            ) : (
              <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-3">
                {credentials.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-slate-500">{label}</dt>
                    <dd className="mt-1 break-words text-slate-900">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <p className="mt-3 text-xs text-slate-400">As entered by the company. The registration numbers are partly hidden.</p>
          </section>

          {awards.length > 0 && (
            <section id="awards" className={`${card} mt-6`}>
              <h2 className="text-lg font-semibold text-slate-900">Tender award results</h2>
              <ul className="mt-3 divide-y divide-slate-100">
                {awards.map((a) => (
                  <li key={a.id} className="py-2 text-sm">
                    <Link href={`/award-results/${a.slug}`} className="font-medium text-brand-accent hover:underline">
                      {a.title}
                    </Link>
                    <p className="text-slate-500">
                      {awardValueText(a.award_value)} · {a.authority}
                      {a.award_date ? ` · ${a.award_date.slice(0, 4)}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section id="reviews" className={`${card} mt-6`}>
            <h2 className="text-lg font-semibold text-slate-900">Reviews</h2>
            {preview ? <p className="mt-2 text-sm text-slate-500">Members can rate and review the company once it is public.</p> : <CompanyReviews slug={slug} company={c.name} />}
          </section>
        </div>

        <aside className={`space-y-4 ${preview ? "pointer-events-none select-none opacity-80" : ""}`}>
          {c.can_enquire && (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-900">Contact {c.name}</h2>
              <p className="mt-1 text-sm text-slate-600">Ask for a quote or more details. Your message goes to the company by email.</p>
              <EnquireButton slug={slug} company={c.name} className="mt-3 w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700" />
              <OpenInTenderConnect full target={{ kind: "company", slug, name: c.name }} />
            </div>
          )}
          {!c.can_enquire && (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <OpenInTenderConnect full target={{ kind: "company", slug, name: c.name }} />
            </div>
          )}
          {c.contact?.available && <DirectoryContact slug={slug} masked={{ phone: c.contact.phone, email: c.contact.email, address: c.contact.address, person: c.contact.person }} />}
          {/* Invitations go by e-mail, so only a company with one is offered. */}
          {c.contact?.email && (
            <TenderConnectAction slug={slug} variant="panel" />
          )}
        </aside>
      </div>

      {places.length > 0 && (
        <section className="mt-8" aria-labelledby="similar">
          <h2 id="similar" className="text-lg font-semibold text-slate-900">
            Find similar companies
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {places.map((x) => (
              <li key={x.href}>
                <Link href={x.href} className="inline-block rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm text-slate-700 hover:border-brand-navy hover:text-brand-navy">
                  {x.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <KeywordLinks title="Also listed in" keywords={listedIn} city={c.city} />
      <KeywordLinks title="Related searches" keywords={related} city={c.city} />
    </div>
  );
}
