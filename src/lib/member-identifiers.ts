// The optional CIN and GSTIN a member gives for its company on the Add company form. They are a CLAIM by the member (the format is checked, nothing is verified against
// the registers), used only to recognise the company: they are never shown publicly, never put in the directory feed and never sent to the programs. A match with a
// researched company is proposed to a person (src/lib/ni-identity.ts), it does not link by itself. Kept outside prisma/schema.prisma (created on first use, like
// member-contact.ts), so no `prisma db push` is needed before a deploy.
import { db } from "@/lib/db";

const SCHEMA_SQL = `CREATE TABLE IF NOT EXISTS member_company_identifiers (
  user_id    TEXT PRIMARY KEY,
  cin        TEXT,
  gstin      TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
)`;

let ready = false;
async function ensureTable() {
  if (ready) return;
  await db.$executeRawUnsafe(SCHEMA_SQL);
  ready = true;
}

export interface MemberIdentifiers {
  cin: string | null;
  gstin: string | null;
}

export async function saveMemberIdentifiers(userId: string, v: MemberIdentifiers): Promise<boolean> {
  try {
    await ensureTable();
    await db.$executeRawUnsafe(
      `INSERT INTO member_company_identifiers (user_id, cin, gstin) VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET cin = EXCLUDED.cin, gstin = EXCLUDED.gstin, updated_at = now()`,
      userId,
      v.cin,
      v.gstin,
    );
    return true;
  } catch {
    return false;
  }
}

export async function readMemberIdentifiers(userId: string): Promise<MemberIdentifiers> {
  try {
    await ensureTable();
    const rows = await db.$queryRawUnsafe<{ cin: string | null; gstin: string | null }[]>(`SELECT cin, gstin FROM member_company_identifiers WHERE user_id = $1`, userId);
    return { cin: rows[0]?.cin ?? null, gstin: rows[0]?.gstin ?? null };
  } catch {
    return { cin: null, gstin: null };
  }
}
