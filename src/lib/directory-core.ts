// Bidcore company directory: the pure rules (no database, no network) so they can be unit-tested. Contractors listed from public business information, and
// members' own companies of every category. The public pages only ever get the MASKED contact; the real values are released by src/lib/directory.ts to a signed-in member.

export const DIRECTORY_TYPES = ["General Contractor", "EPC Contractor", "Works Subcontractor", "Subcontractor", "Design-Build Contractor", "Consultant / PMC", "Architect", "Developer", "Supplier"] as const;
/** What people read for a directory type. Companies saved as "Subcontractor" are the Specialty Contractors; the stored value is not changed. */
export const typeLabel = (type: string | null | undefined): string => (type === "Subcontractor" ? "Specialty Contractor" : type === "Works Subcontractor" ? "Subcontractor" : (type ?? ""));

/** General Contractors and EPC Contractors are found together: choosing (or searching) one also finds the other, the chosen one first. Lower-case stored type names. */
const TOGETHER: Record<string, string> = { "general contractor": "epc contractor", "epc contractor": "general contractor" };

/** The stored types a company-type choice finds: each chosen type, then the one that goes with it. */
export function typesFound(chosen: string[]): string[] {
  const out: string[] = [];
  for (const t of chosen.map((x) => x.trim().toLowerCase()).filter(Boolean)) {
    for (const x of [t, TOGETHER[t]]) if (x && !out.includes(x)) out.push(x);
  }
  return out;
}

/** A word typed in the search that names one of the two types (general, epc) also finds the other type; returns the other type's word, or null. */
export const searchPartner = (word: string): string | null => ({ general: "epc", epc: "general" } as Record<string, string>)[word.trim().toLowerCase()] ?? null;

export const DIRECTORY_CITIES = ["Mumbai", "Delhi"] as const;

/** Which directory type a member's company type belongs to, or null when it is blank or unknown. */
export function directoryTypeFor(companyType: string | null | undefined): (typeof DIRECTORY_TYPES)[number] | null {
  const t = (companyType ?? "").toLowerCase();
  if (!t) return null;
  if (t.includes("design") && t.includes("build")) return "Design-Build Contractor";
  if (t.includes("supplier")) return "Supplier"; // before the trades below: an "Electrical Supplier" is not an electrical subcontractor
  if (t.includes("architect")) return "Architect";
  if (/consultant|pmc/.test(t)) return "Consultant / PMC";
  if (t.includes("developer")) return "Developer";
  // a plain "Subcontractor" does works under a main contractor; the specialty trades are Specialty Contractors (stored as "Subcontractor", read as Specialty Contractor)
  if (t === "subcontractor") return "Works Subcontractor";
  if (/specialty|structural|mep|electrical|plumbing|interior|hvac|fire/.test(t)) return "Subcontractor";
  // EPC (engineering, procurement and construction) is its own type; the other contractors (general, civil, building, infrastructure) build to a design and are General Contractors
  if (/\bepc\b/.test(t)) return "EPC Contractor";
  if (/contractor/.test(t)) return "General Contractor";
  return null;
}

const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export function cleanPhone(raw: string | null | undefined): string | null {
  let digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length < 8) return null;
  if (digits.length > 10 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.length === 10 ? `+91 ${digits}` : (raw ?? "").trim().slice(0, 40) || null;
}

export function cleanEmail(raw: string | null | undefined): string | null {
  const e = (raw ?? "").trim().toLowerCase();
  return EMAIL.test(e) ? e : null;
}

export function hostOf(url: string | null | undefined): string {
  const u = (url ?? "").trim();
  if (!u) return "";
  try {
    const host = new URL(u.includes("//") ? u : `https://${u}`).hostname.toLowerCase();
    return host.startsWith("www.") ? host.slice(4) : host;
  } catch {
    return "";
  }
}

export const normaliseWebsite = (url: string | null | undefined): string | null => {
  const h = hostOf(url);
  return h ? `https://${h}` : null;
};

export const slugify = (text: string, max = 70): string =>
  text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max) || "company";

/** One company is one row: the website's host when it has one, else name + city. */
export const keyOf = (name: string, website: string | null | undefined, city: string): string => hostOf(website) || `${slugify(name)}-${slugify(city)}`;

export function maskPhone(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length < 8) return null;
  const n = digits.slice(-10);
  return `+91 ${n.slice(0, 2)}******${n.slice(-2)}`;
}

export function maskEmail(email: string | null | undefined): string | null {
  if (!email || !email.includes("@")) return null;
  const [local, domain] = [email.slice(0, email.indexOf("@")), email.slice(email.indexOf("@") + 1)];
  const dot = domain.lastIndexOf(".");
  const host = dot > 0 ? domain.slice(0, dot) : domain;
  const tld = dot > 0 ? domain.slice(dot + 1) : "";
  return `${local.slice(0, 1)}***@${host.slice(0, 1)}***.${tld}`;
}

export const maskAddress = (address: string | null | undefined, city: string | null | undefined): string | null =>
  address ? (city ? `**** **** ****, ${city}` : "**** **** ****") : null;

/** Whether a member lets the directory show their own phone, e-mail and the contact person's name. */
export interface ContactChoice {
  showPhone: boolean;
  showEmail: boolean;
  showName: boolean;
}

/** The member's contact as the directory may hold it: nothing for the parts the member hides. */
export const shownContact = (own: { phone: string | null; email: string | null; contactName?: string | null; designation?: string | null }, c: ContactChoice) => ({
  phone: c.showPhone ? own.phone?.trim() || null : null,
  email: c.showEmail ? cleanEmail(own.email) : null,
  contactName: c.showName ? own.contactName?.trim() || null : null,
  designation: c.showName && own.contactName?.trim() ? own.designation?.trim() || null : null,
});

export interface MaskedContact {
  available: true;
  phone: string | null;
  email: string | null;
  address: string | null;
  person: boolean; // a contact person is named; the name itself is only for signed-in members
}

/** What the public pages may show: null when the company has no contact details at all. */
export function publicContact(row: { phone: string | null; email: string | null; address: string | null; city: string | null; contact_name?: string | null }): MaskedContact | null {
  const out = { phone: maskPhone(row.phone), email: maskEmail(row.email), address: maskAddress(row.address, row.city), person: Boolean(row.contact_name?.trim()) };
  return out.phone || out.email || out.address || out.person ? { available: true, ...out } : null;
}
