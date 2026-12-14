// The database side of the search-result pages (seo-listing-core.ts): two grouped queries over the LISTED companies, nothing else. No contact field is read.
import "server-only";
import { cache } from "react";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { ensureTables } from "@/lib/directory";
import { buildListing, type PageText, type TermRow, type TypeRow } from "@/lib/seo-listing-core";

export type Listing = ReturnType<typeof buildListing>;

/** Places, states and trades with how many listed companies each has. Empty when the directory cannot be read (the pages then answer 404). */
export const loadListing = cache(async (): Promise<Listing> => {
  try {
    await ensureTables();
    const [types, terms] = await Promise.all([
      db.$queryRawUnsafe<{ city: string; state: string | null; type: string; n: bigint; v: bigint }[]>(
        `SELECT TRIM(city) AS city, MIN(state) AS state, type, COUNT(*) AS n, COUNT(*) FILTER (WHERE admin_verified_at IS NOT NULL) AS v
           FROM directory_companies WHERE listed = TRUE AND TRIM(city) <> '' GROUP BY TRIM(city), type`,
      ),
      db.$queryRawUnsafe<{ city: string; k: string; label: string; n: bigint }[]>(
        `SELECT TRIM(d.city) AS city, LOWER(TRIM(k)) AS k, MIN(TRIM(k)) AS label, COUNT(DISTINCT d.key) AS n
           FROM directory_companies d
           LEFT JOIN company_extras e ON e.company_key = d.key
           CROSS JOIN LATERAL unnest(d.trades || COALESCE(e.keywords, '{}')) AS k
          WHERE d.listed = TRUE AND TRIM(d.city) <> '' AND TRIM(k) <> ''
          GROUP BY TRIM(d.city), LOWER(TRIM(k))`,
      ),
    ]);
    const typeRows: TypeRow[] = types.map((r) => ({ city: r.city, state: r.state, type: r.type, n: Number(r.n), verified: Number(r.v) }));
    const termRows: TermRow[] = terms.map((r) => ({ city: r.city, term: r.k, label: r.label, n: Number(r.n) }));
    return buildListing(typeRows, termRows);
  } catch {
    return { places: [], regions: [], terms: [] };
  }
});

/** The sitemap's share: every place, place + type, place + trade, state and trade that has enough companies to be offered to search engines. */
export async function seoListingSitemap(minIndexed: number): Promise<string[]> {
  const { places, regions, terms } = await loadListing();
  const paths: string[] = [];
  for (const p of places) {
    if (p.total >= minIndexed) paths.push(`/contractors/in/${p.slug}`);
    for (const t of p.types) if (t.n >= minIndexed && p.total > t.n) paths.push(`/contractors/in/${p.slug}/${t.slug}`); // a type that is every company here would repeat the city page
    for (const t of p.terms) if (t.n >= minIndexed && p.total > t.n) paths.push(`/contractors/in/${p.slug}/${t.slug}`);
  }
  for (const g of regions) if (g.total >= minIndexed && g.cities.length > 1) paths.push(`/contractors/state/${g.slug}`);
  for (const t of terms) if (t.n >= minIndexed) paths.push(`/contractors/trade/${t.slug}`);
  return [...new Set(paths)];
}

/** The head of a listing page: shown to search engines only when `indexable`; a page that repeats another names that one as its canonical address. */
export function listingMetadata(text: PageText, path: string, indexable: boolean, canonicalPath: string = path): Metadata {
  return {
    title: text.title,
    description: text.description,
    alternates: { canonical: canonicalPath },
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
    openGraph: { title: text.title, description: text.description, type: "website", siteName: "Bidcore", locale: "en_IN", url: path },
  };
}
