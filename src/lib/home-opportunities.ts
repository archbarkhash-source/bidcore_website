import "server-only";
import { getTenderKinds, getTenders } from "@/lib/site-tenders";
import type { Tender } from "@/lib/bidcore-api";
import { privateFirst, type OpportunityKind } from "@/lib/opportunity-kind";

// The open tenders shown on the homepage: the same published records as /tenders (read only), each marked private / government where there is evidence.
export type HomeOpportunity = Tender & { kind: OpportunityKind };

export async function getHomeOpportunities(limit = 6): Promise<{ ok: boolean; items: HomeOpportunity[] }> {
  const res = await getTenders({ status: "open", sort: "newest", page_size: "30" });
  if (!res.ok) return { ok: false, items: [] };
  const tenders = res.data.items;
  if (!tenders.length) return { ok: true, items: [] };
  let kinds = new Map<number, OpportunityKind>();
  try {
    kinds = await getTenderKinds();
  } catch {
    // Without these the tenders are still shown, just with no private / government badge.
  }
  const marked = tenders.map((t) => ({ ...t, kind: kinds.get(t.id) ?? null }));
  return { ok: true, items: privateFirst(marked).slice(0, limit) };
}
