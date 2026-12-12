// How complete a company's profile is, as a percentage, and what is missing. Pure rules (no database), used by the admin list and by the "complete your profile" e-mail.
export interface CompletionInput {
  logo: boolean;
  cover: boolean;
  summary: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  website: string | null;
  contactName: string | null;
  trades: number;
  keywords: number;
  state: string | null;
  pincode: string | null;
  businessDetails: boolean; // year established, employees, turnover, GSTIN or Udyam
  products: number; // products and services listed
}

// weights add up to 100
const PARTS: { key: string; label: string; weight: number; has: (c: CompletionInput) => boolean }[] = [
  { key: "logo", label: "Company logo", weight: 10, has: (c) => c.logo },
  { key: "cover", label: "Cover picture", weight: 5, has: (c) => c.cover },
  { key: "summary", label: "About the company (a few lines on what you do)", weight: 15, has: (c) => (c.summary ?? "").trim().length >= 40 },
  { key: "phone", label: "Phone number", weight: 8, has: (c) => !!c.phone?.trim() },
  { key: "email", label: "E-mail address", weight: 8, has: (c) => !!c.email?.trim() },
  { key: "address", label: "Address", weight: 8, has: (c) => !!c.address?.trim() },
  { key: "website", label: "Website", weight: 5, has: (c) => !!c.website?.trim() },
  { key: "contact", label: "Contact person", weight: 5, has: (c) => !!c.contactName?.trim() },
  { key: "trades", label: "Trades and specialisations", weight: 10, has: (c) => c.trades > 0 },
  { key: "keywords", label: "Search keywords", weight: 8, has: (c) => c.keywords > 0 },
  { key: "location", label: "State and PIN code", weight: 6, has: (c) => !!c.state?.trim() && !!c.pincode?.trim() },
  { key: "business", label: "Business details (year established, team size, turnover, GSTIN)", weight: 7, has: (c) => c.businessDetails },
  { key: "products", label: "Products or services you offer", weight: 5, has: (c) => c.products > 0 },
];

export interface Completion {
  percent: number;
  missing: { key: string; label: string }[];
}

export function completion(c: CompletionInput): Completion {
  let got = 0;
  const missing: Completion["missing"] = [];
  for (const p of PARTS) {
    if (p.has(c)) got += p.weight;
    else missing.push({ key: p.key, label: p.label });
  }
  return { percent: got, missing };
}

export const COMPLETION_WEIGHTS_TOTAL = PARTS.reduce((n, p) => n + p.weight, 0);
export const REQUESTS_PER_SEND = 25;
export const REQUEST_GAP_DAYS = 7;
