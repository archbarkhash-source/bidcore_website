// The directory side of the specialty-trade pages (specialty-trades.ts): which trades have companies in which cities. One query, then worked out here.
import "server-only";
import { db } from "@/lib/db";
import { ensureTables } from "@/lib/directory";
import { SPECIALTY_PAGES, citySlugOf, type SpecialtyPage } from "@/lib/specialty-trades";

export interface TradeCity {
  city: string;
  slug: string;
  n: number; // companies listing the trade (a company that lists two of its words may count twice: use for order and "is there any", not as a total)
}

/** For every specialty page, the cities that have at least one listed company for it, the busiest first. Empty when the directory cannot be read. */
export async function tradeCities(): Promise<Map<string, TradeCity[]>> {
  const out = new Map<string, TradeCity[]>();
  try {
    await ensureTables();
    const rows = await db.$queryRawUnsafe<{ k: string; city: string; n: bigint }[]>(
      `SELECT LOWER(TRIM(k)) AS k, d.city, COUNT(DISTINCT d.key) AS n
         FROM directory_companies d
         LEFT JOIN company_extras e ON e.company_key = d.key
         CROSS JOIN LATERAL unnest(d.trades || COALESCE(e.keywords, '{}')) AS k
        WHERE d.listed = TRUE AND TRIM(k) <> '' AND TRIM(d.city) <> ''
        GROUP BY 1, 2`,
    );
    for (const p of SPECIALTY_PAGES) {
      const terms = new Set(p.terms.map((t) => t.toLowerCase()));
      const byCity = new Map<string, TradeCity>();
      for (const r of rows) {
        if (!terms.has(r.k)) continue;
        const slug = citySlugOf(r.city);
        if (!slug) continue;
        const have = byCity.get(slug);
        if (have) have.n += Number(r.n);
        else byCity.set(slug, { city: r.city, slug, n: Number(r.n) });
      }
      if (byCity.size) out.set(p.slug, [...byCity.values()].sort((a, b) => b.n - a.n || a.city.localeCompare(b.city)));
    }
  } catch {
    /* no directory yet: the pages simply have no cities */
  }
  return out;
}

export const hasCompanies = (map: Map<string, TradeCity[]>, p: SpecialtyPage): boolean => (map.get(p.slug)?.length ?? 0) > 0;
