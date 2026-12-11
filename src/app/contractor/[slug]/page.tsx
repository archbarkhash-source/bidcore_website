import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Globe, MapPin } from "lucide-react";
import DirectoryContact from "@/components/DirectoryContact";
import BusinessDetailsSection from "@/components/BusinessDetailsSection";
import EnquireButton from "@/components/EnquireButton";
import { getDirectoryBusiness, getDirectoryCompany, getDirectoryProducts, relatedKeywords } from "@/lib/directory";
import KeywordLinks from "@/components/KeywordLinks";
import { imageUrl, rateText } from "@/lib/company-profile-core";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const res = await getDirectoryCompany(slug);
  if (!res.ok) return { title: "Company not found", robots: { index: false, follow: false } };
  return { title: `${res.data.name} | Bidcore`, description: `${res.data.name}: ${[res.data.type, res.data.city].filter(Boolean).join(", ")} on Bidcore`, alternates: { canonical: `/contractor/${slug}` } };
}

// A Bidcore directory company. The public card never carries real contact details: the contact arrives masked and is opened by a signed-in member (DirectoryContact).
export default async function CompanyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await getDirectoryCompany(slug);
  if (!res.ok) notFound();
  const c = res.data;
  const products = await getDirectoryProducts(slug);
  const business = await getDirectoryBusiness(slug);
  const unique = (list: (string | null)[], taken: string[] = []) => {
    const seen = new Set(taken.map((t) => t.toLowerCase()));
    return list.filter((k): k is string => !!k && !seen.has(k.toLowerCase()) && !!seen.add(k.toLowerCase()));
  };
  const listedIn = unique([c.type, ...c.keywords, ...c.trades]);
  const related = unique(c.type && c.city ? await relatedKeywords(slug, c.type, c.city) : [], listedIn);
  const search = (params: Record<string, string>) => `/contractors?${new URLSearchParams(params)}`;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <nav className="text-sm text-slate-500" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-brand-accent">
          Home
        </Link>{" "}
        &gt;{" "}
        <Link href="/contractors" className="hover:text-brand-accent">
          Companies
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
              {c.type} in {c.city}
            </Link>{" "}
            &gt;{" "}
          </>
        )}
        <span className="text-slate-800">{c.name}</span>
      </nav>
      <div className="mt-3 flex items-center gap-4">
        {c.logo_id && (
          // eslint-disable-next-line @next/next/no-img-element -- served from this site's database
          <img src={imageUrl(c.logo_id)!} alt={`${c.name} logo`} className="h-20 w-20 shrink-0 rounded-lg border border-slate-200 bg-white object-contain" />
        )}
        <div>
          <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">{c.name}</h1>
          {c.type && <p className="mt-1 text-slate-500">{c.type}</p>}
        </div>
      </div>
      <div className="mt-4 space-y-2 text-sm text-slate-600">
        {(c.city || c.state) && (
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-400" />
            {[c.city, c.state].filter(Boolean).join(", ")}
            {c.radius_km && <span className="text-slate-500">· covers up to {c.radius_km} km</span>}
          </p>
        )}
        {c.website && (
          <p className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-slate-400" />
            <a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="text-brand-accent hover:underline">
              {c.website.replace(/^https?:\/\//, "")}
            </a>
          </p>
        )}
      </div>
      {c.can_enquire && (
        <div className="mt-5">
          <EnquireButton slug={slug} company={c.name} className="rounded-full bg-brand-accent px-7 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light" />
        </div>
      )}
      {products.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold text-slate-900">Products and services</h2>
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
        </section>
      )}
      {business && <BusinessDetailsSection details={business} />}
      {c.contact?.available && (
        <div className="mt-8">
          <DirectoryContact slug={slug} masked={{ phone: c.contact.phone, email: c.contact.email, address: c.contact.address, person: c.contact.person }} />
        </div>
      )}
      {/* Invitations go by e-mail, so only a company with one is offered. */}
      {c.contact?.email && (
        <section className="mt-8 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Invite this company to quote</h2>
          <p className="mt-1 text-sm text-slate-600">With BidcoreAI Tender Connect you can invite listed companies to your tender, and they submit their quotation through Bidcore.</p>
          <Link href="/products/tender-connect" className="mt-3 inline-block rounded-full bg-brand-accent px-5 py-2 text-sm font-semibold text-white hover:bg-brand-accent-light">
            See Tender Connect
          </Link>
        </section>
      )}
      <KeywordLinks title="Also listed in" keywords={listedIn} city={c.city} />
      <KeywordLinks title="Related searches" keywords={related} city={c.city} />
    </div>
  );
}
