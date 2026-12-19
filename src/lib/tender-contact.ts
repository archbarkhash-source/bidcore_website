import "server-only";
import { db } from "@/lib/db";
import { ensureTables } from "@/lib/directory";
import { opportunityKind } from "@/lib/opportunity-kind";
import { normaliseName, pickTenderContact, type CompanyCandidate, type TenderContactInfo } from "@/lib/tender-contact-core";

/** The contact of one published tender, or null. Never throws: a tender page works without it. */
export async function getTenderContact(slug: string, anyStatus = false): Promise<TenderContactInfo | null> {
  try {
    const t = (
      await db.$queryRawUnsafe<{ source_key: string; organization: string | null; detail: Record<string, unknown> | null }[]>(
        `SELECT source_key, organization, detail FROM site_tenders WHERE slug = $1${anyStatus ? "" : " AND status = 'published'"} LIMIT 1`,
        slug,
      )
    )[0];
    if (!t) return null;
    const detail = t.detail ?? {};
    const str = (k: string) => (typeof detail[k] === "string" ? (detail[k] as string) : null);
    const kind = opportunityKind({ sourceKey: t.source_key, organization: t.organization, etenderUrl: str("etender_url"), officialUrl: str("official_url"), declared: str("tender_type") });
    const government = kind === "government" || kind === "psu"; // a listed company is not matched by name to a government or PSU tender
    let candidates: CompanyCandidate[] = [];
    if (!government && t.organization) {
      try {
        await ensureTables();
        candidates = await db.$queryRawUnsafe<CompanyCandidate[]>(
          `SELECT slug, name, type, city, website, contact_name, designation, (CASE WHEN hide_email THEN NULL ELSE email END) AS email, (CASE WHEN hide_phone THEN NULL ELSE phone END) AS phone, tender_hidden FROM directory_companies
             WHERE listed = TRUE AND regexp_replace(LOWER(name), '[^[:alnum:]]+', '', 'g') = $1 LIMIT 5`,
          normaliseName(t.organization),
        );
      } catch {
        /* no directory: a contact typed on the tender still shows */
      }
    }
    return pickTenderContact({ organization: t.organization, government, detail }, candidates);
  } catch {
    return null;
  }
}
