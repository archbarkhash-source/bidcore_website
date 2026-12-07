import "server-only";
import { db } from "@/lib/db";
import { getTenders } from "@/lib/site-tenders";
import type { Tender } from "@/lib/bidcore-api";
import { opportunityKind, privateFirst, type OpportunityKind } from "@/lib/opportunity-kind";

// The open tenders shown on the homepage: the same published records as /tenders (read only), each marked private / government where there is evidence.
export type HomeOpportunity = Tender & { kind: OpportunityKind };

type Extra = { id: number; source_key: string; etender_url: string | null; official_url: string | null };

export async function getHomeOpportunities(limit = 6): Promise<{ ok: boolean; items: HomeOpportunity[] }> {
  const res = await getTenders({ status: "open", sort: "newest", page_size: "30" });
  if (!res.ok) return { ok: false, items: [] };
  const tenders = res.data.items;
  if (!tenders.length) return { ok: true, items: [] };
  let extra: Extra[] = [];
  try {
    const ids = tenders.map((t) => Number(t.id)).filter(Number.isInteger);
    extra = await db.$queryRawUnsafe<Extra[]>(
      `SELECT id, source_key, detail->>'etender_url' AS etender_url, detail->>'official_url' AS official_url FROM site_tenders WHERE id IN (${ids.map((_, i) => `$${i + 1}`).join(",")})`,
      ...ids,
    );
  } catch {
    // Without these the tenders are still shown, just with no private / government badge.
  }
  const byId = new Map(extra.map((e) => [e.id, e]));
  const marked = tenders.map((t) => {
    const e = byId.get(t.id);
    return { ...t, kind: e ? opportunityKind({ sourceKey: e.source_key, organization: t.organization, etenderUrl: e.etender_url, officialUrl: e.official_url }) : null };
  });
  return { ok: true, items: privateFirst(marked).slice(0, limit) };
}
