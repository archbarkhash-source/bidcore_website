import "server-only";
import { db } from "@/lib/db";
import { REQUESTS_SQL } from "@/lib/software-requests-schema";

// Requests for the yearly subscription of an installable program. Saved in this site's own database (table software_requests, created on first use) and e-mailed to the
// owner, who issues the signed licence file with desktop/license-generator and sends it back (npm run requests). The payment columns are there for the day an online
// payment provider is connected: it only has to set payment_status = 'paid' (and, later, issue the licence itself).
let ready = false;
export async function ensureRequestsTable() {
  if (ready) return;
  for (const sql of REQUESTS_SQL) await db.$executeRawUnsafe(sql);
  ready = true;
}

export interface NewRequest {
  product: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  country: string;
  machineCode: string | null;
  message: string | null;
}

export async function saveRequest(r: NewRequest): Promise<number> {
  await ensureRequestsTable();
  const rows = await db.$queryRawUnsafe<{ id: number }[]>(
    `INSERT INTO software_requests (product, years, name, email, phone, company, country, machine_code, message) VALUES ($1, 1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    r.product,
    r.name,
    r.email,
    r.phone,
    r.company,
    r.country,
    r.machineCode,
    r.message,
  );
  return rows[0].id;
}

export interface RequestRow {
  id: number;
  product: string;
  years: number;
  name: string;
  email: string;
  company: string;
  machine_code: string | null;
  payment_status: string;
  payment_ref: string | null;
}

/** A request by number AND the e-mail it was made with (a number alone opens nothing). */
export async function requestFor(id: number, email: string): Promise<RequestRow | null> {
  await ensureRequestsTable();
  const rows = await db.$queryRawUnsafe<RequestRow[]>(
    `SELECT id, product, years, name, email, company, machine_code, payment_status, payment_ref FROM software_requests WHERE id = $1 AND lower(email) = lower($2)`,
    id,
    email,
  );
  return rows[0] ?? null;
}

export async function requestById(id: number): Promise<RequestRow | null> {
  await ensureRequestsTable();
  const rows = await db.$queryRawUnsafe<RequestRow[]>(`SELECT id, product, years, name, email, company, machine_code, payment_status, payment_ref FROM software_requests WHERE id = $1`, id);
  return rows[0] ?? null;
}

/** The customer is about to pay this order. Only an unpaid request can be given an order. */
export async function setOrder(id: number, ref: string): Promise<boolean> {
  await ensureRequestsTable();
  const n = await db.$executeRawUnsafe(`UPDATE software_requests SET payment_ref = $2 WHERE id = $1 AND payment_status <> 'paid'`, id, ref);
  return n > 0;
}

/** Payment confirmed (by the checkout signature or the webhook): idempotent, returns true only the first time. */
export async function markPaid(id: number, ref: string): Promise<boolean> {
  await ensureRequestsTable();
  const n = await db.$executeRawUnsafe(`UPDATE software_requests SET payment_status = 'paid', payment_ref = $2, status = CASE WHEN status = 'new' THEN 'paid' ELSE status END WHERE id = $1 AND payment_status <> 'paid'`, id, ref);
  return n > 0;
}
