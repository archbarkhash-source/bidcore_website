import "server-only";
import { db } from "@/lib/db";
import { ensureTables } from "@/lib/directory";
import { matchContractors, type MatchProfile, type MatchRequest, type MatchResponse } from "@/lib/contractor-match-core";
import { searchWords } from "@/lib/contractor-match-request";

// Contractor Match Intelligence over the Bidcore directory. The database does the narrowing (a work word anywhere on the card, the state when it is mandatory); the engine
// (contractor-match-core.ts) scores only what is left. No contact detail is read, and nothing is sent to an AI service.
const MAX_CANDIDATES = 5000;

type Row = {
  slug: string; name: string; type: string; city: string; state: string | null; trades: string[] | null; verified: boolean; updated_at: Date | null;
  keywords: string[] | null; radius_km: number | null; summary: string | null; project_max: number | null; products: string[] | null; projects: { title: string; description: string | null }[] | null;
};

export async function matchDirectory(req: MatchRequest, limit = 60): Promise<{ ok: true; data: MatchResponse } | { ok: false }> {
  const where: string[] = ["c.listed = TRUE"];
  const params: unknown[] = [];
  if (req.trade?.level === "mandatory" || !req.trade?.level) {
    const words = searchWords(req.trade?.terms ?? []);
    if (words.length) {
      params.push(words.map((w) => `%${w}%`));
      const p = `$${params.length}::text[]`;
      where.push(`(c.name ILIKE ANY(${p}) OR array_to_string(c.trades, ' ') ILIKE ANY(${p}) OR array_to_string(COALESCE(e.keywords, '{}'), ' ') ILIKE ANY(${p}) OR COALESCE(e.summary, '') ILIKE ANY(${p})
        OR EXISTS (SELECT 1 FROM company_products pp WHERE pp.company_key = c.key AND pp.name ILIKE ANY(${p})))`);
    }
  }
  if (req.geography?.level === "mandatory") {
    const states = (req.geography.places ?? []).map((x) => (x.state ?? "").trim().toLowerCase()).filter(Boolean);
    const cities = (req.geography.places ?? []).map((x) => (x.city ?? "").trim().toLowerCase()).filter(Boolean);
    if (states.length || cities.length) {
      params.push(states, cities);
      where.push(`(LOWER(c.state) = ANY($${params.length - 1}::text[]) OR LOWER(c.city) = ANY($${params.length}::text[]) OR COALESCE(e.radius_km, 0) >= 500)`);
    }
  }
  try {
    await ensureTables();
    const rows = await db.$queryRawUnsafe<Row[]>(
      `SELECT c.slug, c.name, c.type, c.city, c.state, c.trades, (c.admin_verified_at IS NOT NULL) AS verified, c.updated_at,
              e.keywords, e.radius_km, e.summary, e.project_max,
              (SELECT array_agg(pp.name) FROM company_products pp WHERE pp.company_key = c.key) AS products,
              (SELECT json_agg(json_build_object('title', pr.title, 'description', pr.description)) FROM company_projects pr WHERE pr.company_key = c.key) AS projects
         FROM directory_companies c LEFT JOIN company_extras e ON e.company_key = c.key WHERE ${where.join(" AND ")} LIMIT ${MAX_CANDIDATES}`,
      ...params,
    );
    const profiles: MatchProfile[] = rows.map((r) => ({
      id: r.slug,
      name: r.name,
      trades: r.trades ?? [],
      keywords: [...(r.keywords ?? []), ...(r.products ?? [])],
      text: r.summary,
      state: r.state,
      city: r.city,
      radius_km: r.radius_km,
      projects: r.projects && r.projects.length ? r.projects : null,
      verified: r.verified,
      max_project_value_cr: r.project_max ? Math.round((r.project_max / 1e7) * 100) / 100 : null,
      updated_at: r.updated_at ? r.updated_at.toISOString().slice(0, 10) : null,
    }));
    return { ok: true, data: matchContractors(req, profiles, limit) };
  } catch {
    return { ok: false };
  }
}
