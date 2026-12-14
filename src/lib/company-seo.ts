// What search engines read from a directory company's page: the page title, the description, and the schema.org description of the business.
// Pure (no database): the page passes the company in. Only what is already public on the page is used - never the e-mail, phone or address.
import { typeLabel } from "@/lib/directory-core";
import { SITE_URL } from "@/lib/bidcore-api";

export interface SeoCompany {
  slug: string;
  name: string;
  type: string | null;
  city: string | null;
  state: string | null;
  trades: string[];
  keywords: string[];
  website: string | null;
  summary: string | null;
  logo_url: string | null;
  verified: boolean;
}

const clip = (s: string, n: number): string => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, "")}…`);

/** The directory card as the search-engine rules read it (the logo as an address on this site, never the contact). */
export function seoOf(c: { slug: string; name: string; type: string | null; city: string | null; state: string | null; trades: string[]; keywords: string[]; website: string | null; summary: string | null; logo_id: string | null; verified: boolean }): SeoCompany {
  return { slug: c.slug, name: c.name, type: c.type, city: c.city, state: c.state, trades: c.trades, keywords: c.keywords, website: c.website, summary: c.summary, logo_url: c.logo_id ? `${SITE_URL}/api/company-images/${c.logo_id}` : null, verified: c.verified };
}

/** "Bharani Engineers & Contractors - General Contractor in Chennai, Tamil Nadu | Bidcore": the company name first, then what it is and where. */
export function seoTitle(c: SeoCompany): string {
  const kind = typeLabel(c.type);
  const where = [c.city, c.state].filter(Boolean).join(", ");
  return `${c.name}${kind || where ? " - " : ""}${[kind, where && `${kind ? "in " : ""}${where}`].filter(Boolean).join(" ")} | Bidcore`;
}

export function seoDescription(c: SeoCompany): string {
  const kind = typeLabel(c.type);
  const where = [c.city, c.state].filter(Boolean).join(", ");
  const work = [...c.trades, ...c.keywords].filter((x, i, a) => a.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i).slice(0, 6);
  const lead = `${c.name}${kind ? ` is a ${kind.toLowerCase()}` : ""}${where ? ` in ${where}` : ""}${c.verified ? ", verified by Bidcore" : ""}.`;
  const body = c.summary?.trim() ? ` ${c.summary.trim()}` : work.length ? ` Work: ${work.join(", ")}.` : "";
  return clip(`${lead}${body} Company profile, projects and services on Bidcore.`, 300);
}

export function companyJsonLd(c: SeoCompany, siteUrl: string): Record<string, unknown>[] {
  const url = `${siteUrl}/contractor/${c.slug}`;
  const business: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": c.type && /general|epc|design/i.test(c.type) ? "GeneralContractor" : "HomeAndConstructionBusiness",
    name: c.name,
    url,
    description: seoDescription(c),
    ...(c.logo_url ? { logo: c.logo_url, image: c.logo_url } : {}),
    ...(c.city || c.state ? { address: { "@type": "PostalAddress", ...(c.city ? { addressLocality: c.city } : {}), ...(c.state ? { addressRegion: c.state } : {}), addressCountry: "IN" } } : {}),
    ...(c.trades.length || c.keywords.length ? { knowsAbout: [...c.trades, ...c.keywords].slice(0, 20) } : {}),
    ...(c.website ? { sameAs: [/^https?:\/\//i.test(c.website) ? c.website : `https://${c.website}`] } : {}),
  };
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
      { "@type": "ListItem", position: 2, name: "Contractors & Professionals", item: `${siteUrl}/contractors` },
      { "@type": "ListItem", position: 3, name: c.name, item: url },
    ],
  };
  return [business, crumbs];
}
