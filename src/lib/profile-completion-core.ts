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
const PARTS: { key: string; label: string; tip: string; weight: number; has: (c: CompletionInput) => boolean }[] = [
  { key: "logo", label: "Company logo", tip: "Upload your company logo, so builders recognise you in search results and on your page.", weight: 10, has: (c) => c.logo },
  { key: "cover", label: "Cover picture", tip: "Add a cover picture: a finished project, your site or your team at work.", weight: 5, has: (c) => c.cover },
  { key: "summary", label: "About the company (a few lines on what you do)", tip: "Write three or four lines in About: what you build, where, for whom and what sets you apart (at least 40 characters).", weight: 15, has: (c) => (c.summary ?? "").trim().length >= 40 },
  { key: "phone", label: "Phone number", tip: "Add a phone number so interested builders can reach you.", weight: 8, has: (c) => !!c.phone?.trim() },
  { key: "email", label: "E-mail address", tip: "Add a company e-mail address: enquiries and tender invitations are delivered there.", weight: 8, has: (c) => !!c.email?.trim() },
  { key: "address", label: "Address", tip: "Add your office address, so people know where you work from.", weight: 8, has: (c) => !!c.address?.trim() },
  { key: "website", label: "Website", tip: "Add your website, so visitors can see more of your work.", weight: 5, has: (c) => !!c.website?.trim() },
  { key: "contact", label: "Contact person", tip: "Name a contact person and designation, so enquiries reach the right person.", weight: 5, has: (c) => !!c.contactName?.trim() },
  { key: "trades", label: "Trades and specialisations", tip: "Choose every trade you do: builders search by trade, and a missing trade means a missed search.", weight: 10, has: (c) => c.trades > 0 },
  { key: "keywords", label: "Search keywords", tip: "Add search keywords in the words your customers use, for example “epoxy flooring” or “PEB shed”.", weight: 8, has: (c) => c.keywords > 0 },
  { key: "location", label: "State and PIN code", tip: "Add your state and PIN code, so “near me” and city searches find you.", weight: 6, has: (c) => !!c.state?.trim() && !!c.pincode?.trim() },
  { key: "business", label: "Business details (year established, team size, turnover, GSTIN)", tip: "Add business details: year established, team size, turnover or GSTIN. They show you are an established company.", weight: 7, has: (c) => c.businessDetails },
  { key: "products", label: "Products or services you offer", tip: "List the products or services you offer, with rates if you can.", weight: 5, has: (c) => c.products > 0 },
];

export interface Tip {
  key: string;
  label: string;
  tip: string; // what to do, in plain words
  gain: number; // the percentage points the profile gains
}
export interface Completion {
  percent: number;
  missing: { key: string; label: string }[];
  tips: Tip[]; // what to do next, the biggest gain first
}

export function completion(c: CompletionInput): Completion {
  let got = 0;
  const missing: Completion["missing"] = [];
  const tips: Tip[] = [];
  for (const p of PARTS) {
    if (p.has(c)) got += p.weight;
    else {
      missing.push({ key: p.key, label: p.label });
      tips.push({ key: p.key, label: p.label, tip: p.tip, gain: p.weight });
    }
  }
  tips.sort((a, b) => b.gain - a.gain);
  return { percent: got, missing, tips };
}

export const COMPLETION_WEIGHTS_TOTAL = PARTS.reduce((n, p) => n + p.weight, 0);
export const REQUESTS_PER_SEND = 25;
export const REQUEST_GAP_DAYS = 7;
