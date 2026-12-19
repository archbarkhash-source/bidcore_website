// The website's company admin: storage, over the contractor directory (`directory_companies`). On a member's own company the admin can correct the details, logo, products and projects, give or
// remove the Verified badge and take its profile off tenders (or put it back); hiding and deleting stay with the companies the admin added. Every change is written to `site_admin_audit`. Rules that need no database are in admin-companies-core.ts.
import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { ensureTables } from "@/lib/directory";
import { keyOf, slugify } from "@/lib/directory-core";
import { AdminError, adminAudit } from "@/lib/admin-tenders";
import { normaliseName } from "@/lib/tender-contact-core";
import { companyOrder, companyWhere, type CompanyFilter, type CompanyInput } from "@/lib/admin-companies-core";
import { completionFor, type CompletionOf } from "@/lib/admin-completion";
import type { Tip } from "@/lib/profile-completion-core";

type Row = CompanyInput & { id: number; key: string; slug: string; listed: boolean; tender_hidden: boolean; verified: boolean; verified_note: string | null };

export type AdminCompany = Omit<Row, "key"> & { member: boolean; completion?: number; missing?: string[]; tips?: Tip[]; logo?: boolean; products?: number; askedAt?: string | null; askedTimes?: number };

const COLS = "id, key, slug, name, type, city, state, pincode, country, trades, website, email, phone, address, contact_name, designation, hide_email, hide_phone, listed, tender_hidden, (admin_verified_at IS NOT NULL) AS verified, admin_verified_note AS verified_note";

const toAdmin = ({ key, ...r }: Row): AdminCompany => ({ ...r, trades: r.trades ?? [], member: key.startsWith("member:") });

/** `verified`: true = only the verified, false = only those without the badge, null = all. */
export async function listCompanies(f: CompanyFilter, verified: boolean | null = null): Promise<{ companies: AdminCompany[]; total: number }> {
  await ensureTables();
  const { conditions, params } = companyWhere(f);
  if (verified !== null) conditions.push(verified ? "admin_verified_at IS NOT NULL" : "admin_verified_at IS NULL");
  const where = conditions.length ? conditions.join(" AND ") : "TRUE";
  const total = Number((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM directory_companies WHERE ${where}`, ...params))[0]?.n ?? 0);
  const rows = await db.$queryRawUnsafe<Row[]>(`SELECT ${COLS} FROM directory_companies WHERE ${where} ORDER BY ${companyOrder(f.sort)} LIMIT 100`, ...params);
  // how complete each profile is, so the admin can ask a company to finish it from the same row
  let done = new Map<number, CompletionOf>();
  try {
    done = await completionFor(rows.map((r) => r.id));
  } catch {
    /* the list still works without the percentage */
  }
  return { companies: rows.map((r) => ({ ...toAdmin(r), completion: done.get(r.id)?.percent, missing: done.get(r.id)?.missing, tips: done.get(r.id)?.tips, logo: done.get(r.id)?.logo, products: done.get(r.id)?.products, askedAt: done.get(r.id)?.askedAt, askedTimes: done.get(r.id)?.askedTimes })), total };
}

/** One company, as the list shows it (for opening it from another admin screen). */
export async function companyById(id: number): Promise<AdminCompany | null> {
  if (!Number.isInteger(id) || id < 1) return null;
  await ensureTables();
  const r = (await db.$queryRawUnsafe<Row[]>(`SELECT ${COLS} FROM directory_companies WHERE id = $1`, id))[0];
  if (!r) return null;
  const d = (await completionFor([id]).catch(() => new Map<number, CompletionOf>())).get(id);
  return { ...toAdmin(r), completion: d?.percent, missing: d?.missing, tips: d?.tips, logo: d?.logo, products: d?.products, askedAt: d?.askedAt, askedTimes: d?.askedTimes };
}

/** What the filters of the admin lists offer: the categories and states that exist (with how many companies), and the cities of the chosen state. */
export async function companyFacets(state: string): Promise<{ types: { value: string; n: number }[]; states: { value: string; n: number }[]; cities: { value: string; n: number }[] }> {
  await ensureTables();
  const rows = (sql: string, ...p: unknown[]) => db.$queryRawUnsafe<{ value: string; n: bigint }[]>(sql, ...p).then((r) => r.map((x) => ({ value: x.value, n: Number(x.n) })));
  const [types, states, cities] = await Promise.all([
    rows(`SELECT type AS value, COUNT(*) AS n FROM directory_companies GROUP BY type ORDER BY type`),
    rows(`SELECT state AS value, COUNT(*) AS n FROM directory_companies WHERE state IS NOT NULL AND state <> '' GROUP BY state ORDER BY state`),
    state ? rows(`SELECT city AS value, COUNT(*) AS n FROM directory_companies WHERE lower(state) = lower($1) AND city <> '' GROUP BY city ORDER BY city`, state) : Promise.resolve([]),
  ]);
  return { types, states, cities };
}

async function get(id: number): Promise<Row> {
  const r = (await db.$queryRawUnsafe<Row[]>(`SELECT ${COLS} FROM directory_companies WHERE id = $1`, id))[0];
  if (!r) throw new AdminError(404, "NOT_FOUND", "No such company.");
  return r;
}

async function ownRecord(id: number): Promise<Row> {
  const r = await get(id);
  if (r.key.startsWith("member:")) throw new AdminError(409, "MEMBER_COMPANY", "This company belongs to a member. Only the member can change it.");
  return r;
}

const values = (c: CompanyInput) => [c.name, c.type, c.city, c.state, c.pincode, c.country, c.trades, c.website, c.email, c.phone, c.address, c.contact_name, c.designation, c.hide_email, c.hide_phone];

/** The company whose logo, keywords, products and projects the admin may edit: any, a member's own included (the change log records it). */
export async function companyForProfile(id: number): Promise<{ id: number; key: string; slug: string; name: string }> {
  if (!Number.isInteger(id) || id < 1) throw new AdminError(400, "BAD_ID", "Choose a company.");
  await ensureTables();
  return get(id);
}

export async function createCompany(c: CompanyInput, admin: string): Promise<AdminCompany> {
  await ensureTables();
  const key = keyOf(c.name, c.website, c.city);
  const same = await db.$queryRawUnsafe<{ key: string; name: string }[]>(`SELECT key, name FROM directory_companies WHERE key = $1 OR LOWER(city) = LOWER($2)`, key, c.city);
  const taken = same.find((r) => r.key === key || normaliseName(r.name) === normaliseName(c.name));
  if (taken) throw new AdminError(409, "ALREADY_LISTED", `Already in the directory as "${taken.name}". Search for it below.`);
  let slug = `${slugify(c.name)}-${slugify(c.city)}`;
  if ((await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM directory_companies WHERE slug = $1`, slug)).length) slug = `${slug}-${randomUUID().slice(0, 4)}`;
  const rows = await db.$queryRawUnsafe<Row[]>(
    `INSERT INTO directory_companies (key, slug, name, type, city, state, pincode, country, trades, website, email, phone, address, contact_name, designation, hide_email, hide_phone, verified_on)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::text[], $10, $11, $12, $13, $14, $15, $16, $17, CURRENT_DATE) RETURNING ${COLS}`,
    key,
    slug,
    ...values(c),
  );
  await adminAudit(admin, "company_add", null, null, toAdmin(rows[0]));
  return toAdmin(rows[0]);
}

/** The admin may correct any company's details, a member's own included; hiding and deleting stay with the companies the admin added. */
export async function updateCompany(id: number, c: CompanyInput, admin: string): Promise<AdminCompany> {
  await ensureTables();
  const before = await get(id);
  const rows = await db.$queryRawUnsafe<Row[]>(
    `UPDATE directory_companies SET name = $2, type = $3, city = $4, state = $5, pincode = $6, country = $7, trades = $8::text[], website = $9, email = $10, phone = $11, address = $12,
       contact_name = $13, designation = $14, hide_email = $15, hide_phone = $16, verified_on = CURRENT_DATE, updated_at = now() WHERE id = $1 RETURNING ${COLS}`,
    id,
    ...values(c),
  );
  await adminAudit(admin, "company_update", null, toAdmin(before), toAdmin(rows[0]));
  return toAdmin(rows[0]);
}

export async function setCompanyListed(id: number, listed: boolean, admin: string): Promise<AdminCompany> {
  await ensureTables();
  await ownRecord(id);
  const rows = await db.$queryRawUnsafe<Row[]>(`UPDATE directory_companies SET listed = $2, updated_at = now() WHERE id = $1 RETURNING ${COLS}`, id, listed);
  await adminAudit(admin, listed ? "company_show" : "company_hide", null, null, { id, name: rows[0].name });
  return toAdmin(rows[0]);
}

/** Removes a company the admin added, with its logo, keywords, products and enquiries. The change log keeps what the company record said. A member's company cannot be deleted here. */
export async function deleteCompany(id: number, admin: string): Promise<{ id: number; name: string; slug: string }> {
  await ensureTables();
  const before = await ownRecord(id);
  for (const table of ["company_extras", "company_products", "company_projects", "company_images", "company_enquiries"]) await db.$executeRawUnsafe(`DELETE FROM ${table} WHERE company_key = $1`, before.key);
  await db.$executeRawUnsafe(`DELETE FROM directory_companies WHERE id = $1`, id);
  await adminAudit(admin, "company_delete", null, toAdmin(before), null);
  return { id, name: before.name, slug: before.slug };
}

/**
 * "Remove from database": takes ANY directory company out completely, a member's own profile included (a fake or unwanted profile cannot be deleted by anyone else). It
 * removes the company record with its logo, keywords, products, projects, images and enquiries, so the contractor directory, the sitemap and the desktop programs' next sync no
 * longer carry it. The member's sign-in account is NOT touched (the member can add a profile again); the change log keeps what the record said.
 */
export async function removeCompany(id: number, admin: string): Promise<{ id: number; name: string; slug: string; member: boolean }> {
  await ensureTables();
  const before = await get(id);
  for (const table of ["company_extras", "company_products", "company_projects", "company_images", "company_enquiries"]) await db.$executeRawUnsafe(`DELETE FROM ${table} WHERE company_key = $1`, before.key);
  await db.$executeRawUnsafe(`DELETE FROM directory_companies WHERE id = $1`, id);
  await adminAudit(admin, "company_remove", null, toAdmin(before), { key: before.key }); // the key lets the admin screens show "Profile deleted" against the member
  return { id, name: before.name, slug: before.slug, member: before.key.startsWith("member:") };
}

/**
 * The Verified badge. The admin gives it after checking the company, and says how it was checked (the note is kept with the company and in the change log), so a
 * badge always has a reason behind it. It may be given to any directory company, including one a member added, and taken away again.
 */
export async function setCompanyVerified(id: number, verified: boolean, note: string | null, admin: string): Promise<AdminCompany> {
  await ensureTables();
  const before = await get(id);
  const rows = await db.$queryRawUnsafe<Row[]>(
    verified
      ? `UPDATE directory_companies SET admin_verified_at = now(), admin_verified_note = $2, updated_at = now() WHERE id = $1 RETURNING ${COLS}`
      : `UPDATE directory_companies SET admin_verified_at = NULL, admin_verified_note = NULL, updated_at = now() WHERE id = $1 RETURNING ${COLS}`,
    ...(verified ? [id, note] : [id]),
  );
  await adminAudit(admin, verified ? "company_verify" : "company_unverify", null, null, { id, name: before.name, note });
  return toAdmin(rows[0]);
}

export async function setTenderHidden(id: number, hidden: boolean, admin: string): Promise<AdminCompany> {
  await ensureTables();
  const before = await get(id);
  const rows = await db.$queryRawUnsafe<Row[]>(`UPDATE directory_companies SET tender_hidden = $2, updated_at = now() WHERE id = $1 RETURNING ${COLS}`, id, hidden);
  await adminAudit(admin, hidden ? "company_tender_remove" : "company_tender_allow", null, null, { id, name: before.name });
  return toAdmin(rows[0]);
}
