// The website's company admin: the pure rules (no database, no network), so they can be unit-tested. See admin-companies.ts for the storage.
import { DIRECTORY_TYPES, cleanEmail, cleanPhone, normaliseWebsite } from "@/lib/directory-core";
import { cleanPincode } from "@/lib/pincode-core";

export interface CompanyInput {
  name: string;
  type: (typeof DIRECTORY_TYPES)[number];
  city: string;
  state: string | null;
  pincode: string | null;
  country: string;
  trades: string[];
  website: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  contact_name: string | null;
  designation: string | null;
}

/** How the company was checked, as the admin wrote it: needed to give the Verified badge (3 to 300 characters). */
export function parseVerificationNote(v: unknown): { ok: true; note: string } | { ok: false; message: string } {
  const note = typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, 300) : "";
  return note.length >= 3 ? { ok: true, note } : { ok: false, message: "Write how you checked the company (for example: GSTIN and website checked)." };
}

export type ParsedCompany = { ok: true; value: CompanyInput } | { ok: false; field: string; message: string };

const text = (v: unknown, max: number): string | null => (typeof v === "string" ? v.trim().slice(0, max) || null : null);

/** Validates what the admin typed. Nothing is invented: an empty optional field stays empty; a value in the wrong shape is refused with the field's name. */
export function parseCompanyInput(b: Record<string, unknown>): ParsedCompany {
  const bad = (field: string, message: string): ParsedCompany => ({ ok: false, field, message });
  const name = text(b.name, 300);
  if (!name || name.length < 2) return bad("name", "Enter the company name.");
  const type = DIRECTORY_TYPES.find((t) => t === b.type);
  if (!type) return bad("type", "Choose the company type.");
  const city = text(b.city, 120);
  if (!city) return bad("city", "Enter the city.");
  const rawPin = text(b.pincode, 12);
  const pincode = cleanPincode(rawPin);
  if (rawPin && !pincode) return bad("pincode", "Enter the 6-digit PIN code, for example 400001.");
  const rawWebsite = text(b.website, 300);
  const website = normaliseWebsite(rawWebsite);
  if (rawWebsite && !website?.includes(".")) return bad("website", "Enter a valid website address.");
  const rawEmail = text(b.email, 200);
  const email = cleanEmail(rawEmail);
  if (!rawEmail) return bad("email", "Enter the contact email.");
  if (!email) return bad("email", "Enter a valid email address.");
  const rawPhone = text(b.phone, 40);
  const phone = cleanPhone(rawPhone);
  if (!rawPhone) return bad("phone", "Enter the contact phone number.");
  if (!phone) return bad("phone", "Enter a valid phone number.");
  const address = text(b.address, 400);
  if (!address) return bad("address", "Enter the company address.");
  const trades = (typeof b.trades === "string" ? b.trades.split(",") : Array.isArray(b.trades) ? b.trades : [])
    .map((t) => text(t, 60))
    .filter((t): t is string => !!t)
    .slice(0, 12);
  const contactName = text(b.contact_name, 120);
  return {
    ok: true,
    value: {
      name,
      type,
      city,
      state: text(b.state, 100),
      pincode,
      country: text(b.country, 80) ?? "India",
      trades,
      website,
      email,
      phone,
      address,
      contact_name: contactName,
      designation: contactName ? text(b.designation, 100) : null,
    },
  };
}
