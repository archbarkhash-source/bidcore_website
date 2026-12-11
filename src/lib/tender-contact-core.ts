// Whom to contact about a tender: the pure rules (no database, no network), so they can be unit-tested. See tender-contact.ts for the storage.
// A publisher's contact on a tender is shown to every viewer.

/** Company names are compared without capitals, spaces or punctuation, and otherwise exactly. */
export const normaliseName = (name: string | null | undefined): string => (name ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

export interface CompanyCandidate {
  slug: string;
  name: string;
  type: string | null;
  city: string | null;
  website: string | null;
  contact_name: string | null;
  designation: string | null;
  email: string | null;
  phone: string | null;
  tender_hidden: boolean; // the admin took this company off tenders
}

export interface TenderContactInfo {
  company: string | null;
  companySlug: string | null; // the company's public page, when the tender was matched to a company
  about: string | null; // the company's type and city
  website: string | null;
  name: string | null;
  designation: string | null;
  email: string | null;
  phone: string | null;
  fromProfile: boolean; // taken from the company's profile, not typed on the tender
}

const text = (v: unknown): string | null => (typeof v === "string" ? v.trim() || null : null);

/**
 * The contact typed on the tender itself, else the profile of the company that published it. A company is matched only for a tender that is not a government one,
 * and only when exactly one listed company carries the tender's organisation name.
 */
export function pickTenderContact(t: { organization: string | null; government: boolean; detail: Record<string, unknown> }, candidates: CompanyCandidate[]): TenderContactInfo | null {
  const wanted = normaliseName(t.organization);
  const matches = t.government || !wanted ? [] : candidates.filter((c) => normaliseName(c.name) === wanted);
  const company = matches.length === 1 && !matches[0].tender_hidden ? matches[0] : null;
  const base = {
    company: t.organization,
    companySlug: company?.slug ?? null,
    about: company ? [company.type, company.city].filter(Boolean).join(" · ") || null : null,
    website: company?.website ?? null,
  };

  const typed = { name: text(t.detail.contact_name), designation: text(t.detail.contact_designation), email: text(t.detail.contact_email), phone: text(t.detail.contact_phone) };
  if (typed.name || typed.email || typed.phone) return { ...base, ...typed, fromProfile: false };
  if (company) return { ...base, name: company.contact_name, designation: company.designation, email: company.email, phone: company.phone, fromProfile: true };
  return null;
}
