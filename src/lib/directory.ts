import "server-only";
import { db } from "@/lib/db";
import { directoryTypeFor, normaliseWebsite, publicContact, searchPartner, slugify, typesFound, type MaskedContact } from "@/lib/directory-core";
import { DIRECTORY_SCHEMA_SQL } from "@/lib/directory-schema";
import { ensureSchema } from "@/lib/schema-version";
import { COUNTRIES } from "@/lib/roles";
import { PIN_SQL, citiesWithin, cleanRadius, pincodeSearch } from "@/lib/pincode-core";
import { WORD_ALTERNATIVES, facetInQuery, facetSql, normTerm } from "@/lib/seo-facets";
import { maskGstin, maskUdyam, type BusinessDetails } from "@/lib/company-profile-core";

// The Bidcore contractor directory lives in this site's own Postgres (Neon) database, in `directory_companies`, and is read straight from the pages on Vercel:
// no separate backend server. Created and filled by `npm run directory:import` (scripts/directory-import.ts; the SQL is in src/lib/directory-schema.ts).

export interface DirectoryCompany {
  slug: string;
  name: string;
  type: string | null;
  state: string | null;
  city: string | null;
  trades: string[];
  website: string | null;
  contact?: MaskedContact;
  verified_on?: string | null;
  keywords: string[];
  radius_km: number | null;
  logo_id: string | null;
  cover_id: string | null;
  cover_ids: string[]; // the cover slideshow in order (the first is cover_id)
  summary: string | null;
  pincode: string | null;
  can_enquire: boolean; // there is an e-mail an enquiry can be delivered to (it is not necessarily shown)
  verified: boolean; // the website admin checked the company and gave it the Verified badge
  tcUser: boolean; // the company has a Tender Connect account (a free trial counts)
  /** With a typed search: 1 = every word is in its name, place, trades or keywords (best match), 2 = a word is found elsewhere on its card (second best), 3 = not a keyword match but a contractor in the searched place (by scope). Null without a typed search. */
  match_tier?: number | null;
}

export interface DirectoryPage {
  items: DirectoryCompany[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

type Row = {
  id: number;
  slug: string;
  name: string;
  type: string;
  city: string;
  state: string | null;
  trades: string[] | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  contact_name: string | null;
  designation: string | null;
  verified_on: Date | null;
  keywords: string[] | null;
  radius_km: number | null;
  logo_id: string | null;
  cover_id: string | null;
  cover_extra_ids: string[] | null;
  summary: string | null;
  pincode: string | null;
  can_enquire: boolean;
  verified: boolean;
  tc_user: boolean;
  match_tier?: number | null;
};

const toPublic = (r: Row): DirectoryCompany => {
  const contact = publicContact(r);
  return {
    slug: r.slug,
    name: r.name,
    type: r.type,
    state: r.state,
    city: r.city,
    trades: r.trades ?? [],
    website: r.website,
    keywords: r.keywords ?? [],
    radius_km: r.radius_km ?? null,
    logo_id: r.logo_id ?? null,
    cover_id: r.cover_id ?? null,
    cover_ids: r.cover_id ? [r.cover_id, ...(r.cover_extra_ids ?? [])] : [],
    summary: r.summary ?? null,
    pincode: r.pincode ?? null,
    can_enquire: Boolean(r.can_enquire),
    verified: Boolean(r.verified),
    tcUser: Boolean(r.tc_user),
    match_tier: r.match_tier ?? null,
    ...(contact ? { contact, verified_on: r.verified_on ? r.verified_on.toISOString().slice(0, 10) : null } : {}),
  };
};

const extra = (column: string) => `(SELECT e.${column} FROM company_extras e WHERE e.company_key = directory_companies.key) AS ${column}`;
const COLUMNS = `id, slug, name, type, city, state, trades, website, (CASE WHEN hide_email THEN NULL ELSE email END) AS email, (CASE WHEN hide_phone THEN NULL ELSE phone END) AS phone, address, contact_name, designation, verified_on, (email IS NOT NULL OR key LIKE 'member:%') AS can_enquire, (admin_verified_at IS NOT NULL) AS verified, EXISTS (SELECT 1 FROM tc_account_company t WHERE t.company_key = directory_companies.key) AS tc_user, ${PIN_SQL} AS pincode, ${extra("keywords")}, ${extra("radius_km")}, ${extra("logo_id")}, ${extra("cover_id")}, ${extra("cover_extra_ids")}, ${extra("summary")}`;

/** The company types a place search falls back on (see searchClause): the ones that carry out or run construction work. */
const SCOPE_TYPES = ["general contractor", "epc contractor", "works subcontractor", "subcontractor", "design-build contractor"];

type Filters = { q?: string; city?: string; cityIs?: string; radius?: string; state?: string; types?: string[]; trades?: string[] };

/** The WHERE clause (and the order) of a search, shared by the list and by the counts beside it. `skip` leaves one filter out, so the counts of a filter show what each of its values would give. */
function searchClause(f: Filters, skip?: keyof Filters) {
  const where: string[] = ["listed = TRUE"];
  const params: unknown[] = [];
  const add = (sql: string, value: unknown) => {
    params.push(value);
    where.push(sql.replace("?", `$${params.length}`));
  };
  // Every word typed must be found in the name, the type, the region, a trade, a search keyword or the name of a product or service.
  const words = (f.q ?? "").trim().slice(0, 100).split(/\s+/).filter(Boolean).slice(0, 8);
  // A phrase that names a trade in other words ("fitout", "pre-engineered building", "RCC contractor") also finds the companies of that trade, however they wrote it, and ranks them first.
  const named = words.length > 1 || (words[0] && words[0].length > 1) ? facetInQuery(words.join(" ")) : null;
  const tradeFound = named ? facetSql(named.facet, params) : null;
  // A single letter alone is "companies whose name starts with it": "R" finds Rahangdale ..., not every name, city or trade with an r in it.
  if (words.length === 1 && /^\p{L}$/u.test(words[0])) {
    params.push(`${words[0]}%`);
    where.push(`name ILIKE $${params.length}`);
    words.length = 0;
  }
  const weak: string[] = []; // the word found anywhere on the card
  const strong: string[] = []; // the word found in the name, the place, a trade or a search keyword
  for (const word of words) {
    params.push(`%${word}%`);
    const n = `$${params.length}`;
    const partner = searchPartner(word); // "general" also finds EPC contractors and "epc" also finds general contractors
    let typeMatch = `type ILIKE ${n}`;
    if (partner) {
      params.push(`%${partner}%`);
      typeMatch += ` OR type ILIKE $${params.length}`;
    }
    const coreOf = (p: string) => `name ILIKE ${p} OR city ILIKE ${p} OR state ILIKE ${p} OR array_to_string(trades, ' ') ILIKE ${p}
        OR EXISTS (SELECT 1 FROM company_extras e WHERE e.company_key = directory_companies.key AND array_to_string(e.keywords, ' ') ILIKE ${p})`;
    // another name for the same place or word (Bangalore = Bengaluru, Madras = Chennai) finds the same companies
    let core = coreOf(n);
    for (const alt of WORD_ALTERNATIVES[normTerm(word)] ?? []) {
      params.push(`%${alt}%`);
      core += ` OR ${coreOf(`$${params.length}`)}`;
    }
    strong.push(`(${core})`);
    weak.push(
      `(${core} OR ${typeMatch}
        OR EXISTS (SELECT 1 FROM company_products p WHERE p.company_key = directory_companies.key AND (p.name ILIKE ${n} OR array_to_string(p.keywords, ' ') ILIKE ${n})))`,
    );
  }
  // The location box takes a 6-digit PIN code or a place name. A code finds the companies with that code, then the others in its postal area (same first 3 digits),
  // and, for a large city's code, a company that has only that city on file. A place name may be part of a name: "Mumbai" finds "Navi Mumbai".
  const pin = skip === "city" ? null : pincodeSearch(f.city);
  let order = "name ASC";
  let placed = false; // a place or PIN code was typed
  // with a radius, the companies of every known city whose centre is that near also count (see pincode-core)
  const km = cleanRadius(f.radius);
  const near = skip === "city" || !km ? [] : citiesWithin(f.city, km);
  const nearSql = () => {
    params.push(near);
    return `LOWER(city) = ANY($${params.length}::text[])`;
  };
  if (pin) {
    params.push(pin.pin, pin.area);
    const [p, a] = [`$${params.length - 1}`, `$${params.length}`];
    let match = `${PIN_SQL} = ${p} OR LEFT(${PIN_SQL}, 3) = ${a}`;
    if (pin.city) {
      params.push(pin.city);
      match += ` OR (${PIN_SQL} IS NULL AND LOWER(city) = LOWER($${params.length}))`;
    }
    if (near.length) match += ` OR ${nearSql()}`;
    where.push(`(${match})`);
    order = `CASE WHEN ${PIN_SQL} = ${p} THEN 0 WHEN LEFT(${PIN_SQL}, 3) = ${a} THEN 1 ELSE 2 END, name ASC`;
    placed = true;
  } else if (f.city?.trim() && skip !== "city") {
    params.push(`%${f.city.trim().slice(0, 60)}%`);
    let cityTest = `city ILIKE $${params.length}`;
    for (const alt of WORD_ALTERNATIVES[normTerm(f.city)] ?? []) {
      params.push(`%${alt}%`);
      cityTest += ` OR city ILIKE $${params.length}`; // Bangalore also finds the companies that wrote Bengaluru
    }
    where.push(near.length ? `(${cityTest} OR ${nearSql()})` : `(${cityTest})`);
    placed = true;
  }
  if (f.cityIs?.trim()) add("LOWER(city) = LOWER(?)", f.cityIs.trim().slice(0, 80)); // exactly this city (the SEO place pages: "Delhi" must not also bring "New Delhi")
  if (f.state?.trim() && skip !== "state") add("LOWER(state) = LOWER(?)", f.state.trim());
  // company types: a company is found when it is of ANY of those chosen (the names are the stored directory types)
  const types = (f.types ?? []).map((t) => t.trim().slice(0, 60).toLowerCase()).filter(Boolean).slice(0, 10);
  if (types.length && skip !== "types") {
    params.push(typesFound(types)); // a General Contractor choice also finds EPC contractors, and the other way round
    where.push(`LOWER(type) = ANY($${params.length}::text[])`);
    params.push(types);
    order = `CASE WHEN LOWER(type) = ANY($${params.length}::text[]) THEN 0 ELSE 1 END, ${order}`; // the chosen type first, then the one that goes with it
  }
  // trades / specializations: a company is found when it lists ANY of those chosen, as a trade or as a search keyword
  const chosen = (f.trades ?? []).map((t) => t.trim().slice(0, 60).toLowerCase()).filter(Boolean).slice(0, 15);
  if (chosen.length && skip !== "trades") {
    params.push(chosen);
    const t = `$${params.length}::text[]`;
    where.push(
      `(EXISTS (SELECT 1 FROM unnest(trades) x WHERE LOWER(x) = ANY(${t}))
        OR EXISTS (SELECT 1 FROM company_extras e WHERE e.company_key = directory_companies.key AND EXISTS (SELECT 1 FROM unnest(e.keywords) x WHERE LOWER(x) = ANY(${t}))))`,
    );
  }
  // The typed words RANK the companies, they do not only filter: best match first (the words are in the name, a trade or a keyword), then the second best (a word is found
  // anywhere on the card), then - only when a place was typed - the contractors of that place by scope (a works / EPC / specialty / design-build contractor), nearest first.
  let tier: string | null = null;
  if (weak.length) {
    const anyWord = weak.join(" OR ");
    params.push(SCOPE_TYPES);
    const scope = `LOWER(type) = ANY($${params.length}::text[])`;
    const either = tradeFound ? `(${anyWord}) OR (${tradeFound})` : anyWord;
    where.push(placed ? `((${either}) OR ${scope})` : `(${either})`);
    tier = `(CASE WHEN ${tradeFound ? `(${tradeFound}) OR ` : ""}${strong.join(" AND ")} THEN 1 WHEN ${either} THEN 2 ELSE 3 END)`;
    order = `${tier}, ${order}`;
  }
  return { clause: where.join(" AND "), params, order, tier };
}

/** `member`: the caller has checked that a signed-in member is asking, so the cards carry the real contact instead of the masked one. */
export async function listDirectory(f: Filters & { page?: number; page_size?: number }, member = false): Promise<{ ok: true; data: DirectoryPage } | { ok: false; status: number }> {
  const page = Math.max(1, f.page ?? 1);
  const size = Math.min(60, Math.max(1, f.page_size ?? 24));
  const { clause, params, order, tier } = searchClause(f);
  try {
    await ensureTables(); // the columns read below may be newer than the table
    const total = Number((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM directory_companies WHERE ${clause}`, ...params))[0]?.n ?? 0);
    const rows = await db.$queryRawUnsafe<Row[]>(
      `SELECT ${COLUMNS}, ${tier ?? "NULL::int"} AS match_tier FROM directory_companies WHERE ${clause} ORDER BY ${order} LIMIT ${size} OFFSET ${(page - 1) * size}`,
      ...params,
    );
    const items = rows.map((r) => {
      const card = toPublic(r);
      return member && card.contact ? { ...card, contact: { ...card.contact, phone: r.phone, email: r.email, address: r.address } } : card;
    });
    return { ok: true, data: { items, total, page, page_size: size, pages: Math.max(1, Math.ceil(total / size)) } };
  } catch {
    return { ok: false, status: 0 }; // table not created yet, or the database is unreachable: the page shows its "temporarily unavailable" text
  }
}

/** The same page of cards as listDirectory, for a clause the caller built (the search-engine pages). The caller keeps `clause` to listed companies and passes every value as a parameter. */
export async function listByClause(clause: string, params: unknown[], order: string, page: number, size: number): Promise<{ ok: true; data: DirectoryPage } | { ok: false; status: number }> {
  const p = Math.max(1, page);
  const sz = Math.min(60, Math.max(1, size));
  try {
    await ensureTables();
    const total = Number((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM directory_companies WHERE ${clause}`, ...params))[0]?.n ?? 0);
    const rows = await db.$queryRawUnsafe<Row[]>(`SELECT ${COLUMNS}, NULL::int AS match_tier FROM directory_companies WHERE ${clause} ORDER BY ${order} LIMIT ${sz} OFFSET ${(p - 1) * sz}`, ...params);
    return { ok: true, data: { items: rows.map(toPublic), total, page: p, page_size: sz, pages: Math.max(1, Math.ceil(total / sz)) } };
  } catch {
    return { ok: false, status: 0 };
  }
}

/** Every LISTED directory company's page, for the sitemap: slug + last change only (no contact field is read). Empty when the directory is not set up. */
export async function directorySitemap(): Promise<{ slug: string; updatedAt: Date }[]> {
  try {
    const rows = await db.$queryRawUnsafe<{ slug: string; updated_at: Date }[]>(`SELECT slug, updated_at FROM directory_companies WHERE listed = TRUE ORDER BY slug LIMIT 45000`);
    return rows.map((r) => ({ slug: r.slug, updatedAt: new Date(r.updated_at) }));
  } catch {
    return [];
  }
}

/** `includeHidden` is for the admin's preview of a draft (a company not listed yet). */
export async function getDirectoryCompany(slug: string, includeHidden = false): Promise<{ ok: true; data: DirectoryCompany } | { ok: false; status: number }> {
  try {
    await ensureTables();
    const rows = await db.$queryRawUnsafe<Row[]>(`SELECT ${COLUMNS} FROM directory_companies WHERE slug = $1 AND (listed = TRUE OR $2::boolean) LIMIT 1`, slug, includeHidden);
    return rows[0] ? { ok: true, data: toPublic(rows[0]) } : { ok: false, status: 404 };
  } catch {
    return { ok: false, status: 0 };
  }
}

export interface DirectoryProduct {
  id: number;
  name: string;
  description: string | null;
  rate: number | null;
  unit: string | null;
  keywords: string[] | null; // what a buyer would type to find it
  image_id: string | null;
}

/** The products and services of a listed company; empty when it has none or they cannot be read. */
export async function getDirectoryProducts(slug: string, includeHidden = false): Promise<DirectoryProduct[]> {
  try {
    return await db.$queryRawUnsafe<DirectoryProduct[]>(
      `SELECT p.id, p.name, p.description, p.rate, p.unit, p.keywords, p.image_id FROM company_products p JOIN directory_companies c ON c.key = p.company_key
        WHERE c.slug = $1 AND (c.listed = TRUE OR $2::boolean) ORDER BY p.id`,
      slug,
      includeHidden,
    );
  } catch {
    return [];
  }
}

export interface DirectoryProject {
  id: number;
  title: string;
  client: string | null;
  location: string | null; // the city
  year: number | null;
  description: string | null;
  image_id: string | null;
}

/** The projects a listed company shows; empty when it has none or they cannot be read. */
export async function getDirectoryProjects(slug: string, includeHidden = false): Promise<DirectoryProject[]> {
  try {
    return await db.$queryRawUnsafe<DirectoryProject[]>(
      `SELECT p.id, p.title, p.client, p.location, p.year, p.description, p.image_id FROM company_projects p JOIN directory_companies c ON c.key = p.company_key
        WHERE c.slug = $1 AND (c.listed = TRUE OR $2::boolean) ORDER BY p.id`,
      slug,
      includeHidden,
    );
  } catch {
    return [];
  }
}

/** The business details of a listed company, with the GSTIN and Udyam number already partly hidden; null when it has none or they cannot be read. */
export async function getDirectoryBusiness(slug: string, includeHidden = false): Promise<BusinessDetails | null> {
  try {
    const r = (
      await db.$queryRawUnsafe<BusinessDetails[]>(
        `SELECT e.summary, e.project_min, e.project_max, e.office_address AS address, e.established, e.employees, e.turnover, e.gstin, e.udyam, e.payment_modes, e.property_types
           FROM company_extras e JOIN directory_companies c ON c.key = e.company_key WHERE c.slug = $1 AND (c.listed = TRUE OR $2::boolean)`,
        slug,
        includeHidden,
      )
    )[0];
    if (!r) return null;
    const b = { ...r, gstin: maskGstin(r.gstin), udyam: maskUdyam(r.udyam), payment_modes: r.payment_modes ?? [], property_types: r.property_types ?? [] };
    return Object.values(b).some((v) => (Array.isArray(v) ? v.length : v)) ? b : null;
  } catch {
    return null;
  }
}

export interface FacetValue {
  value: string;
  count: number;
}

/** The trades / specializations (trades and search keywords) of the companies the other filters leave, most common first, with how many companies list each. */
export async function directoryTrades(f: Filters, limit = 30): Promise<FacetValue[]> {
  const { clause, params } = searchClause(f, "trades");
  try {
    const rows = await db.$queryRawUnsafe<{ k: string; n: bigint }[]>(
      `SELECT MIN(TRIM(k)) AS k, COUNT(DISTINCT directory_companies.key) AS n
         FROM directory_companies
         CROSS JOIN LATERAL unnest(trades || COALESCE((SELECT e.keywords FROM company_extras e WHERE e.company_key = directory_companies.key), '{}')) AS k
        WHERE ${clause} AND TRIM(k) <> ''
        GROUP BY LOWER(TRIM(k)) ORDER BY n DESC, MIN(TRIM(k)) LIMIT ${Math.min(60, Math.max(1, limit))}`,
      ...params,
    );
    return rows.map((r) => ({ value: r.k, count: Number(r.n) }));
  } catch {
    return [];
  }
}

/** The cities that have a listed company, for the region box of the search. */
export async function directoryCities(): Promise<string[]> {
  try {
    return (await db.$queryRawUnsafe<{ city: string }[]>(`SELECT DISTINCT city FROM directory_companies WHERE listed = TRUE AND city <> '' ORDER BY city LIMIT 500`)).map((r) => r.city);
  } catch {
    return [];
  }
}

/** What companies of the same type list as trades and keywords, those in the same city first: the "Related searches" of a company page. */
export async function relatedKeywords(slug: string, type: string, city: string): Promise<string[]> {
  try {
    const rows = await db.$queryRawUnsafe<{ k: string }[]>(
      `SELECT MIN(k) AS k FROM directory_companies c
         LEFT JOIN company_extras e ON e.company_key = c.key
         CROSS JOIN LATERAL unnest(c.trades || COALESCE(e.keywords, '{}')) AS k
        WHERE c.listed = TRUE AND c.type = $1 AND c.slug <> $2 AND TRIM(k) <> ''
        GROUP BY LOWER(k)
        ORDER BY BOOL_OR(LOWER(c.city) = LOWER($3)) DESC, COUNT(*) DESC, MIN(k) LIMIT 30`,
      type,
      slug,
      city,
    );
    return rows.map((r) => r.k);
  } catch {
    return [];
  }
}

export interface RevealedContact {
  phone: string | null;
  email: string | null;
  address: string | null;
  website: string | null;
  contactName: string | null;
  designation: string | null;
}

export type RevealResult = { ok: true; contact: RevealedContact } | { ok: false; status: 404 | 503; message: string };

/** The real contact of one company, for a signed-in member. Every opening is recorded (member, company, day). */
export async function revealDirectoryContact(slug: string, memberId: string | null): Promise<RevealResult> {
  try {
    await ensureTables();
    const rows = await db.$queryRawUnsafe<Row[]>(`SELECT ${COLUMNS} FROM directory_companies WHERE slug = $1 AND listed = TRUE LIMIT 1`, slug);
    const row = rows[0];
    if (!row || !(row.phone || row.email || row.address || row.contact_name)) return { ok: false, status: 404, message: "No contact details are listed for this company." };
    // The website admin (no member id) sees the contact like a signed-in member, but it is not counted as a member's opening.
    if (memberId) await db.$executeRawUnsafe(`INSERT INTO directory_contact_views (member_id, company_id, day) VALUES ($1, $2, CURRENT_DATE) ON CONFLICT DO NOTHING`, memberId, row.id);
    return { ok: true, contact: { phone: row.phone, email: row.email, address: row.address, website: row.website, contactName: row.contact_name, designation: row.designation } };
  } catch {
    return { ok: false, status: 503, message: "Contact details are temporarily unavailable. Please try again in a few minutes." };
  }
}

export async function ensureTables() {
  await ensureSchema("directory", DIRECTORY_SCHEMA_SQL);
}

/** The address of a member's own public directory page, or null when the company is not listed. */
export async function memberDirectorySlug(userId: string): Promise<string | null> {
  try {
    const rows = await db.$queryRawUnsafe<{ slug: string }[]>(`SELECT slug FROM directory_companies WHERE key = $1 AND listed = TRUE LIMIT 1`, `member:${userId}`);
    return rows[0]?.slug ?? null;
  } catch {
    return null;
  }
}

/** The PIN code a member entered for their own company (not one read from an address), or null. */
export async function memberPincode(userId: string): Promise<string | null> {
  try {
    await ensureTables();
    return (await db.$queryRawUnsafe<{ pincode: string | null }[]>(`SELECT pincode FROM directory_companies WHERE key = $1`, `member:${userId}`))[0]?.pincode ?? null;
  } catch {
    return null;
  }
}

/** Change only the contact of a member's listing (the member showed or hid parts of it). `slug` is null when the company is not listed. */
export async function setMemberDirectoryContact(userId: string, c: { phone: string | null; email: string | null; contactName: string | null; designation: string | null }): Promise<{ ok: boolean; slug: string | null }> {
  try {
    await ensureTables();
    const rows = await db.$queryRawUnsafe<{ slug: string }[]>(
      `UPDATE directory_companies SET phone = $2, email = $3, contact_name = $4, designation = $5, updated_at = now() WHERE key = $1 RETURNING slug`,
      `member:${userId}`,
      c.phone,
      c.email,
      c.contactName,
      c.designation,
    );
    return { ok: true, slug: rows[0]?.slug ?? null };
  } catch {
    return { ok: false, slug: null };
  }
}

/** A member's own company card -> the directory. Listed when the member chose to be listed AND the company type is a contractor type; otherwise any earlier
 *  listing is switched off. The contact fields are only the ones the member lets the directory show (see shownContact); no address is stored. Returns whether it is listed. */
export async function syncMemberDirectory(
  userId: string,
  c: { companyName: string; companyType: string | null; city: string | null; state: string | null; trades: string[]; website: string | null; listed: boolean; country?: string; pincode?: string | null; phone: string | null; email: string | null; contactName: string | null; designation: string | null },
): Promise<boolean> {
  const type = directoryTypeFor(c.companyType);
  const key = `member:${userId}`;
  try {
    await ensureTables();
    if (!type || !c.listed) {
      await db.$executeRawUnsafe(`UPDATE directory_companies SET listed = FALSE, phone = NULL, email = NULL, contact_name = NULL, designation = NULL, updated_at = now() WHERE key = $1`, key);
      return false;
    }
    const countryName = COUNTRIES.find((x) => x.code === (c.country ?? "IN"))?.label ?? "India";
    const city = c.city || c.state || countryName;
    const slug = `${slugify(c.companyName)}-${slugify(city)}-m${userId.slice(-6).toLowerCase()}`;
    await db.$executeRawUnsafe(
      `INSERT INTO directory_companies (key, slug, name, type, city, state, trades, website, country, phone, email, contact_name, designation, pincode, verified_on)
       VALUES ($1, $2, $3, $4, $5, $6, $7::text[], $8, $9, $10, $11, $12, $13, $15, CURRENT_DATE)
       ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name, type = EXCLUDED.type, city = EXCLUDED.city, state = EXCLUDED.state, trades = EXCLUDED.trades,
         website = EXCLUDED.website, country = EXCLUDED.country, phone = EXCLUDED.phone, email = EXCLUDED.email, contact_name = EXCLUDED.contact_name, designation = EXCLUDED.designation,
         pincode = CASE WHEN $14::boolean THEN EXCLUDED.pincode ELSE directory_companies.pincode END, listed = TRUE, updated_at = now()`,
      key,
      slug,
      c.companyName,
      type,
      city,
      c.state,
      c.trades.slice(0, 12),
      normaliseWebsite(c.website),
      countryName,
      c.phone,
      c.email,
      c.contactName,
      c.designation,
      c.pincode !== undefined, // the form was saved: its code, even an empty one, replaces the old; a listing switch leaves it alone
      c.pincode ?? null,
    );
    return true;
  } catch {
    return false; // the company card itself is already saved; the directory copy is retried the next time the member saves
  }
}
