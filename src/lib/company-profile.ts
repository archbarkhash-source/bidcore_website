// Storage for a company's profile extras. Everything hangs on the directory's company key ("member:<id>" for a member's own company), so the same code serves
// members and the admin. Pictures are small (shrunk in the browser) and kept in this database. Tables: see directory-schema.ts.
import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { ensureTables } from "@/lib/directory";
import { MAX_COVERS, MAX_PRODUCTS, MAX_PROJECTS, type BusinessDetails, type ImageFile, type ProductInput, type ProfileInput, type ProjectInput } from "@/lib/company-profile-core";

export interface CompanyProduct extends ProductInput {
  id: number;
  image_id: string | null;
}

export interface CompanyProject extends ProjectInput {
  id: number;
  image_id: string | null;
}

export interface CompanyProfile {
  business: BusinessDetails;
  cover_id: string | null;
  cover_ids: string[]; // the whole cover slideshow, in order; the first is cover_id
  projects: CompanyProject[];
  keywords: string[];
  radius_km: number | null;
  logo_id: string | null;
  products: CompanyProduct[];
}

export class ProfileError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function readProfile(key: string): Promise<CompanyProfile> {
  await ensureTables();
  const e = (
    await db.$queryRawUnsafe<(Partial<BusinessDetails> & { keywords: string[] | null; radius_km: number | null; logo_id: string | null; cover_id: string | null; cover_extra_ids: string[] | null })[]>(
      `SELECT keywords, radius_km, logo_id, cover_id, cover_extra_ids, summary, project_min, project_max, office_address AS address, established, employees, turnover, gstin, udyam, payment_modes, property_types FROM company_extras WHERE company_key = $1`,
      key,
    )
  )[0];
  const business: BusinessDetails = {
    summary: e?.summary ?? null,
    project_min: e?.project_min ?? null,
    project_max: e?.project_max ?? null,
    address: e?.address ?? null,
    established: e?.established ?? null,
    employees: e?.employees ?? null,
    turnover: e?.turnover ?? null,
    gstin: e?.gstin ?? null,
    udyam: e?.udyam ?? null,
    payment_modes: e?.payment_modes ?? [],
    property_types: e?.property_types ?? [],
  };
  const products = await db.$queryRawUnsafe<CompanyProduct[]>(`SELECT id, kind, name, description, rate, unit, image_id FROM company_products WHERE company_key = $1 ORDER BY id`, key);
  const projects = await db.$queryRawUnsafe<CompanyProject[]>(`SELECT id, title, location, year, description, image_id FROM company_projects WHERE company_key = $1 ORDER BY id`, key);
  return { business, cover_id: e?.cover_id ?? null, cover_ids: e?.cover_id ? [e.cover_id, ...(e.cover_extra_ids ?? [])] : [], projects, keywords: e?.keywords ?? [], radius_km: e?.radius_km ?? null, logo_id: e?.logo_id ?? null, products };
}

/** The company's street address, on its own: saving the company card must not touch the other business details. null or empty clears it. */
export async function saveOfficeAddress(key: string, address: string | null): Promise<void> {
  await ensureTables();
  await db.$executeRawUnsafe(
    `INSERT INTO company_extras (company_key, office_address) VALUES ($1, $2)
     ON CONFLICT (company_key) DO UPDATE SET office_address = EXCLUDED.office_address, updated_at = now()`,
    key,
    address,
  );
}

export async function readOfficeAddress(key: string): Promise<string | null> {
  try {
    await ensureTables();
    return (await db.$queryRawUnsafe<{ a: string | null }[]>(`SELECT office_address AS a FROM company_extras WHERE company_key = $1`, key))[0]?.a ?? null;
  } catch {
    return null;
  }
}

export async function saveBusiness(key: string, b: BusinessDetails): Promise<void> {
  await ensureTables();
  await db.$executeRawUnsafe(
    `INSERT INTO company_extras (company_key, summary, established, employees, turnover, gstin, udyam, payment_modes, property_types, project_min, project_max, office_address)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::text[], $9::text[], $10, $11, $12)
     ON CONFLICT (company_key) DO UPDATE SET project_min = EXCLUDED.project_min, project_max = EXCLUDED.project_max, office_address = EXCLUDED.office_address, summary = EXCLUDED.summary, established = EXCLUDED.established, employees = EXCLUDED.employees, turnover = EXCLUDED.turnover,
       gstin = EXCLUDED.gstin, udyam = EXCLUDED.udyam, payment_modes = EXCLUDED.payment_modes, property_types = EXCLUDED.property_types, updated_at = now()`,
    key,
    b.summary,
    b.established,
    b.employees,
    b.turnover,
    b.gstin,
    b.udyam,
    b.payment_modes,
    b.property_types,
    b.project_min,
    b.project_max,
    b.address,
  );
}

export async function saveProfile(key: string, p: ProfileInput): Promise<void> {
  await ensureTables();
  await db.$executeRawUnsafe(
    `INSERT INTO company_extras (company_key, keywords, radius_km) VALUES ($1, $2::text[], $3)
     ON CONFLICT (company_key) DO UPDATE SET keywords = EXCLUDED.keywords, radius_km = EXCLUDED.radius_km, updated_at = now()`,
    key,
    p.keywords,
    p.radius_km,
  );
}

async function storeImage(key: string, image: ImageFile): Promise<string> {
  const id = randomUUID();
  await db.$executeRawUnsafe(`INSERT INTO company_images (id, company_key, mime, data) VALUES ($1, $2, $3, decode($4, 'base64'))`, id, key, image.mime, image.data.toString("base64"));
  return id;
}

const dropImage = async (key: string, id: string | null | undefined) => {
  if (id) await db.$executeRawUnsafe(`DELETE FROM company_images WHERE id = $1 AND company_key = $2`, id, key);
};

/** A new logo, or null to remove it. */
export async function saveLogo(key: string, image: ImageFile | null): Promise<void> {
  await ensureTables();
  const old = (await db.$queryRawUnsafe<{ logo_id: string | null }[]>(`SELECT logo_id FROM company_extras WHERE company_key = $1`, key))[0]?.logo_id;
  const id = image ? await storeImage(key, image) : null;
  await db.$executeRawUnsafe(`INSERT INTO company_extras (company_key, logo_id) VALUES ($1, $2) ON CONFLICT (company_key) DO UPDATE SET logo_id = EXCLUDED.logo_id, updated_at = now()`, key, id);
  await dropImage(key, old);
}

const coversOf = async (key: string): Promise<string[]> => {
  const r = (await db.$queryRawUnsafe<{ cover_id: string | null; cover_extra_ids: string[] | null }[]>(`SELECT cover_id, cover_extra_ids FROM company_extras WHERE company_key = $1`, key))[0];
  return r?.cover_id ? [r.cover_id, ...(r.cover_extra_ids ?? [])] : [];
};
const setCovers = (key: string, ids: string[]) =>
  db.$executeRawUnsafe(
    `INSERT INTO company_extras (company_key, cover_id, cover_extra_ids) VALUES ($1, $2, $3::text[])
     ON CONFLICT (company_key) DO UPDATE SET cover_id = EXCLUDED.cover_id, cover_extra_ids = EXCLUDED.cover_extra_ids, updated_at = now()`,
    key,
    ids[0] ?? null,
    ids.slice(1),
  );

/** A new first cover picture (the slides after it stay), or null to remove the whole slideshow. */
export async function saveCover(key: string, image: ImageFile | null): Promise<void> {
  await ensureTables();
  const old = await coversOf(key);
  if (!image) {
    await setCovers(key, []);
    for (const id of old) await dropImage(key, id);
    return;
  }
  const id = await storeImage(key, image);
  await setCovers(key, [id, ...old.slice(1)]);
  await dropImage(key, old[0]);
}

/** Adds a picture to the end of the cover slideshow (up to MAX_COVERS). */
export async function addCoverSlide(key: string, image: ImageFile): Promise<void> {
  await ensureTables();
  const old = await coversOf(key);
  if (old.length >= MAX_COVERS) throw new ProfileError(409, `The cover can show up to ${MAX_COVERS} pictures. Remove one first.`);
  await setCovers(key, [...old, await storeImage(key, image)]);
}

/** Takes one picture out of the cover slideshow; the next one becomes the first when the first is removed. */
export async function removeCoverSlide(key: string, imageId: string): Promise<void> {
  await ensureTables();
  const old = await coversOf(key);
  if (!old.includes(imageId)) throw new ProfileError(404, "No such cover picture.");
  await setCovers(key, old.filter((x) => x !== imageId));
  await dropImage(key, imageId);
}

export async function addProject(key: string, p: ProjectInput, image: ImageFile | null): Promise<void> {
  await ensureTables();
  const n = Number((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM company_projects WHERE company_key = $1`, key))[0]?.n ?? 0);
  if (n >= MAX_PROJECTS) throw new ProfileError(409, `A company can show up to ${MAX_PROJECTS} projects. Remove one first.`);
  const imageId = image ? await storeImage(key, image) : null;
  await db.$executeRawUnsafe(`INSERT INTO company_projects (company_key, title, location, year, description, image_id) VALUES ($1, $2, $3, $4, $5, $6)`, key, p.title, p.location, p.year, p.description, imageId);
}

export async function removeProject(key: string, id: number): Promise<void> {
  await ensureTables();
  const rows = await db.$queryRawUnsafe<{ image_id: string | null }[]>(`DELETE FROM company_projects WHERE id = $1 AND company_key = $2 RETURNING image_id`, id, key);
  if (!rows.length) throw new ProfileError(404, "No such project.");
  await dropImage(key, rows[0].image_id);
}

export async function addProduct(key: string, p: ProductInput, image: ImageFile | null): Promise<void> {
  await ensureTables();
  const n = Number((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM company_products WHERE company_key = $1`, key))[0]?.n ?? 0);
  if (n >= MAX_PRODUCTS) throw new ProfileError(409, `A company can list up to ${MAX_PRODUCTS} products and services. Remove one first.`);
  const imageId = image ? await storeImage(key, image) : null;
  await db.$executeRawUnsafe(
    `INSERT INTO company_products (company_key, kind, name, description, rate, unit, image_id) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    key,
    p.kind,
    p.name,
    p.description,
    p.rate,
    p.unit,
    imageId,
  );
}

export async function removeProduct(key: string, id: number): Promise<void> {
  await ensureTables();
  const rows = await db.$queryRawUnsafe<{ image_id: string | null }[]>(`DELETE FROM company_products WHERE id = $1 AND company_key = $2 RETURNING image_id`, id, key);
  if (!rows.length) throw new ProfileError(404, "No such product or service.");
  await dropImage(key, rows[0].image_id);
}

export async function readImage(id: string): Promise<{ mime: string; data: Buffer } | null> {
  const r = (await db.$queryRawUnsafe<{ mime: string; data: string }[]>(`SELECT mime, encode(data, 'base64') AS data FROM company_images WHERE id = $1`, id))[0];
  return r ? { mime: r.mime, data: Buffer.from(r.data, "base64") } : null;
}
