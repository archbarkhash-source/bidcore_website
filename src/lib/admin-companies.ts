// The website's company admin: storage, over the contractor directory (`directory_companies`). A member's own company is that member's record: the admin can only take its
// profile off tenders (or put it back). Every change is written to `site_admin_audit`. Rules that need no database are in admin-companies-core.ts.
import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { ensureTables } from "@/lib/directory";
import { keyOf, slugify } from "@/lib/directory-core";
import { AdminError, adminAudit } from "@/lib/admin-tenders";
import { normaliseName } from "@/lib/tender-contact-core";
import type { CompanyInput } from "@/lib/admin-companies-core";

type Row = CompanyInput & { id: number; key: string; slug: string; listed: boolean; tender_hidden: boolean };

export type AdminCompany = Omit<Row, "key"> & { member: boolean };

const COLS = "id, key, slug, name, type, city, state, country, trades, website, email, phone, address, contact_name, designation, listed, tender_hidden";

const toAdmin = ({ key, ...r }: Row): AdminCompany => ({ ...r, trades: r.trades ?? [], member: key.startsWith("member:") });

export async function listCompanies(q: string): Promise<{ companies: AdminCompany[]; total: number }> {
  await ensureTables();
  const like = `%${q.trim().slice(0, 100)}%`;
  const where = "name ILIKE $1 OR city ILIKE $1 OR type ILIKE $1";
  const total = Number((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM directory_companies WHERE ${where}`, like))[0]?.n ?? 0);
  const rows = await db.$queryRawUnsafe<Row[]>(`SELECT ${COLS} FROM directory_companies WHERE ${where} ORDER BY id DESC LIMIT 100`, like);
  return { companies: rows.map(toAdmin), total };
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

const values = (c: CompanyInput) => [c.name, c.type, c.city, c.state, c.country, c.trades, c.website, c.email, c.phone, c.address, c.contact_name, c.designation];

/** The company whose logo, keywords and products the admin may edit: any but a member's own. */
export async function companyForProfile(id: number): Promise<{ id: number; key: string; slug: string; name: string }> {
  if (!Number.isInteger(id) || id < 1) throw new AdminError(400, "BAD_ID", "Choose a company.");
  await ensureTables();
  return ownRecord(id);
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
    `INSERT INTO directory_companies (key, slug, name, type, city, state, country, trades, website, email, phone, address, contact_name, designation, verified_on)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::text[], $9, $10, $11, $12, $13, $14, CURRENT_DATE) RETURNING ${COLS}`,
    key,
    slug,
    ...values(c),
  );
  await adminAudit(admin, "company_add", null, null, toAdmin(rows[0]));
  return toAdmin(rows[0]);
}

export async function updateCompany(id: number, c: CompanyInput, admin: string): Promise<AdminCompany> {
  await ensureTables();
  const before = await ownRecord(id);
  const rows = await db.$queryRawUnsafe<Row[]>(
    `UPDATE directory_companies SET name = $2, type = $3, city = $4, state = $5, country = $6, trades = $7::text[], website = $8, email = $9, phone = $10, address = $11,
       contact_name = $12, designation = $13, verified_on = CURRENT_DATE, updated_at = now() WHERE id = $1 RETURNING ${COLS}`,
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

export async function setTenderHidden(id: number, hidden: boolean, admin: string): Promise<AdminCompany> {
  await ensureTables();
  const before = await get(id);
  const rows = await db.$queryRawUnsafe<Row[]>(`UPDATE directory_companies SET tender_hidden = $2, updated_at = now() WHERE id = $1 RETURNING ${COLS}`, id, hidden);
  await adminAudit(admin, hidden ? "company_tender_remove" : "company_tender_allow", null, null, { id, name: before.name });
  return toAdmin(rows[0]);
}
