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
  /** keep the contact e-mail / phone off the directory pages (the admin's switch); the details stay on file */
  hide_email: boolean;
  hide_phone: boolean;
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
      hide_email: b.hide_email === true,
      hide_phone: b.hide_phone === true,
    },
  };
}

// ---- Finding companies in the admin lists: search, A-Z letter, category (type), state, city and the order. One definition for the SQL (admin-companies.ts) and for lists filtered in
// the browser or on the server after loading (profile completion), so every admin list filters and sorts the same way.
export type CompanySort = "newest" | "oldest" | "name" | "name_desc" | "city" | "state" | "type";
export const COMPANY_SORTS: { value: CompanySort; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name", label: "Name A to Z" },
  { value: "name_desc", label: "Name Z to A" },
  { value: "city", label: "City A to Z" },
  { value: "state", label: "State A to Z" },
  { value: "type", label: "Category" },
];
export const COMPANY_LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "#"] as const; // "#" = a name that starts with a digit or a sign

export interface CompanyFilter {
  q: string;
  letter: string; // "" = any, "A".."Z", "#"
  type: string; // "" = any
  state: string;
  city: string;
  sort: CompanySort;
}
export const NO_FILTER: CompanyFilter = { q: "", letter: "", type: "", state: "", city: "", sort: "newest" };

type Source = URLSearchParams | Record<string, string | undefined>;
const pick = (s: Source, k: string) => (s instanceof URLSearchParams ? s.get(k) : s[k]) ?? "";

export function parseCompanyFilter(s: Source, defaultSort: CompanySort = "newest"): CompanyFilter {
  const letter = pick(s, "letter").trim().toUpperCase().slice(0, 1);
  const sort = pick(s, "sort") as CompanySort;
  return {
    q: pick(s, "q").trim().slice(0, 100),
    letter: /^[A-Z#]$/.test(letter) ? letter : "",
    type: pick(s, "type").trim().slice(0, 60),
    state: pick(s, "state").trim().slice(0, 60),
    city: pick(s, "city").trim().slice(0, 80),
    sort: COMPANY_SORTS.some((o) => o.value === sort) ? sort : defaultSort,
  };
}

/** The address-bar form of a filter, as the admin API reads it (only what is set). */
export function companyFilterQuery(f: Partial<CompanyFilter>, extra: Record<string, string> = {}): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...f, ...extra })) if (v) qs.set(k, String(v));
  return qs.toString();
}

const likeEscape = (s: string) => s.replace(/[!%_]/g, (c) => `!${c}`); // used with ESCAPE '!'
const isSingleLetter = (q: string) => /^\p{L}$/u.test(q);

/** SQL for the filter over directory_companies: conditions (joined by AND, using $1.. from `first`) and their values. A single letter typed in the search means "names that start with it". */
export function companyWhere(f: CompanyFilter, first = 1): { conditions: string[]; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, value: unknown) => {
    params.push(value);
    conditions.push(sql.split("?").join(`$${first + params.length - 1}`));
  };
  if (f.q) {
    if (isSingleLetter(f.q)) add("name ILIKE ? ESCAPE '!'", `${likeEscape(f.q)}%`);
    else add("(name ILIKE ? ESCAPE '!' OR city ILIKE ? ESCAPE '!' OR type ILIKE ? ESCAPE '!' OR state ILIKE ? ESCAPE '!')", `%${likeEscape(f.q)}%`);
  }
  if (f.letter === "#") conditions.push("name !~* '^[a-z]'");
  else if (f.letter) add("name ILIKE ?", `${f.letter}%`);
  if (f.type) add("type = ?", f.type);
  if (f.state) add("lower(state) = lower(?)", f.state);
  if (f.city) add("lower(city) = lower(?)", f.city);
  return { conditions, params };
}

export function companyOrder(sort: CompanySort): string {
  switch (sort) {
    case "oldest": return "id ASC";
    case "name": return "lower(name) ASC, id";
    case "name_desc": return "lower(name) DESC, id";
    case "city": return "lower(city) ASC, lower(name) ASC";
    case "state": return "lower(COALESCE(state, '')) ASC, lower(name) ASC";
    case "type": return "type ASC, lower(name) ASC";
    default: return "id DESC";
  }
}

export interface Findable { name: string; city: string; state: string | null; type: string; id?: number }

/** The same filter for companies already loaded. */
export function matchesCompany(c: Findable, f: CompanyFilter): boolean {
  const name = c.name.trim().toLowerCase();
  if (f.q) {
    const q = f.q.toLowerCase();
    if (isSingleLetter(f.q) ? !name.startsWith(q) : ![c.name, c.city, c.type, c.state ?? ""].some((v) => v.toLowerCase().includes(q))) return false;
  }
  if (f.letter === "#" ? /^[a-z]/i.test(name) : f.letter && !name.startsWith(f.letter.toLowerCase())) return false;
  if (f.type && c.type !== f.type) return false;
  if (f.state && (c.state ?? "").toLowerCase() !== f.state.toLowerCase()) return false;
  if (f.city && c.city.toLowerCase() !== f.city.toLowerCase()) return false;
  return true;
}

export function compareCompanies(a: Findable, b: Findable, sort: CompanySort): number {
  const s = (x: string | null | undefined, y: string | null | undefined) => (x ?? "").toLowerCase().localeCompare((y ?? "").toLowerCase());
  switch (sort) {
    case "oldest": return (a.id ?? 0) - (b.id ?? 0);
    case "name": return s(a.name, b.name);
    case "name_desc": return s(b.name, a.name);
    case "city": return s(a.city, b.city) || s(a.name, b.name);
    case "state": return s(a.state, b.state) || s(a.name, b.name);
    case "type": return s(a.type, b.type) || s(a.name, b.name);
    default: return (b.id ?? 0) - (a.id ?? 0);
  }
}
