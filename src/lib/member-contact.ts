// The contact person a member names on the Add company form (who receives tender invites): name and designation. Their e-mail and mobile are the member's own,
// given at sign-up (the e-mail verified by a one-time code), so they are not stored again here. Kept outside prisma/schema.prisma on purpose (like the directory tables), so the table is
// created on first use and no `prisma db push` is needed before a deploy.
import { db } from "@/lib/db";
import type { ContactChoice } from "@/lib/directory-core";

const SCHEMA_SQL = `CREATE TABLE IF NOT EXISTS member_company_contacts (
  user_id      TEXT PRIMARY KEY,
  contact_name TEXT,
  designation  TEXT,
  country      TEXT,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
)`;

let ready = false;
async function ensureTable() {
  if (ready) return;
  await db.$executeRawUnsafe(SCHEMA_SQL);
  await db.$executeRawUnsafe(`ALTER TABLE member_company_contacts ADD COLUMN IF NOT EXISTS country TEXT`); // tables made before the Country field existed
  await db.$executeRawUnsafe(`ALTER TABLE member_company_contacts ADD COLUMN IF NOT EXISTS show_phone BOOLEAN NOT NULL DEFAULT TRUE`);
  await db.$executeRawUnsafe(`ALTER TABLE member_company_contacts ADD COLUMN IF NOT EXISTS show_email BOOLEAN NOT NULL DEFAULT TRUE`);
  // FALSE for rows saved before this column existed: those members were told their contact person's name is not shown.
  await db.$executeRawUnsafe(`ALTER TABLE member_company_contacts ADD COLUMN IF NOT EXISTS show_name BOOLEAN NOT NULL DEFAULT FALSE`);
  ready = true;
}

export interface MemberContact {
  contactName: string | null;
  designation: string | null;
  country: string | null; // ISO 3166-1 alpha-2
}

export async function saveMemberContact(userId: string, c: MemberContact): Promise<boolean> {
  try {
    await ensureTable();
    await db.$executeRawUnsafe(
      `INSERT INTO member_company_contacts (user_id, contact_name, designation, country) VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO UPDATE SET contact_name = EXCLUDED.contact_name, designation = EXCLUDED.designation, country = EXCLUDED.country, updated_at = now()`,
      userId,
      c.contactName,
      c.designation,
      c.country,
    );
    return true;
  } catch {
    return false;
  }
}

export async function readMemberContact(userId: string): Promise<MemberContact | null> {
  try {
    await ensureTable();
    const rows = await db.$queryRawUnsafe<{ contact_name: string | null; designation: string | null; country: string | null }[]>(
      `SELECT contact_name, designation, country FROM member_company_contacts WHERE user_id = $1`,
      userId,
    );
    return rows[0] ? { contactName: rows[0].contact_name, designation: rows[0].designation, country: rows[0].country } : null;
  } catch {
    return null;
  }
}

/** Everything is shown for a member who has saved nothing yet. If the choice cannot be read, everything is treated as hidden, so nothing hidden is published by mistake. */
export async function readContactChoice(userId: string): Promise<ContactChoice> {
  try {
    await ensureTable();
    const rows = await db.$queryRawUnsafe<{ show_phone: boolean; show_email: boolean; show_name: boolean }[]>(`SELECT show_phone, show_email, show_name FROM member_company_contacts WHERE user_id = $1`, userId);
    return rows[0] ? { showPhone: rows[0].show_phone, showEmail: rows[0].show_email, showName: rows[0].show_name } : { showPhone: true, showEmail: true, showName: true };
  } catch {
    return { showPhone: false, showEmail: false, showName: false };
  }
}

export async function saveContactChoice(userId: string, c: ContactChoice): Promise<boolean> {
  try {
    await ensureTable();
    await db.$executeRawUnsafe(
      `INSERT INTO member_company_contacts (user_id, show_phone, show_email, show_name) VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO UPDATE SET show_phone = EXCLUDED.show_phone, show_email = EXCLUDED.show_email, show_name = EXCLUDED.show_name, updated_at = now()`,
      userId,
      c.showPhone,
      c.showEmail,
      c.showName,
    );
    return true;
  } catch {
    return false;
  }
}
