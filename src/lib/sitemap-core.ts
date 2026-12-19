// The sitemap as files: one file while it is small, a sitemap index and several files once it grows. A sitemap file may hold at most 50,000 addresses (and 50 MB); the files here stop at
// 40,000, so a later growth of the last file never reaches the limit between two builds of the sitemap. Pure: the entries come from sitemap-entries.ts.

export interface SitemapEntry { url: string; lastModified?: Date | string; changeFrequency?: string; priority?: number }

/** Addresses per sitemap file (Google's limit is 50,000). */
export const SITEMAP_MAX_URLS = 40000;

/** The size used: SITEMAP_MAX_URLS, or the value of SITEMAP_URLS_PER_FILE when it is a number from 50 to 49,000 (only to try the splitting on a small site). */
export function perFile(setting: string | undefined = process.env.SITEMAP_URLS_PER_FILE): number {
  const n = Number(setting);
  return Number.isInteger(n) && n >= 50 && n <= 49000 ? n : SITEMAP_MAX_URLS;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const day = (d: Date | string | undefined) => {
  if (!d) return null;
  const t = d instanceof Date ? d : new Date(d);
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
};

/** The entries cut into files of at most `size` addresses, in order (always at least one file). */
export function chunkEntries<T>(entries: T[], size = SITEMAP_MAX_URLS): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < entries.length; i += size) out.push(entries.slice(i, i + size));
  return out.length ? out : [[]];
}

export function urlsetXml(entries: SitemapEntry[]): string {
  const rows = entries.map((e) => {
    const m = day(e.lastModified);
    return `<url><loc>${esc(e.url)}</loc>${m ? `<lastmod>${m}</lastmod>` : ""}${e.changeFrequency ? `<changefreq>${esc(e.changeFrequency)}</changefreq>` : ""}${typeof e.priority === "number" ? `<priority>${e.priority.toFixed(1)}</priority>` : ""}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${rows.join("")}</urlset>\n`;
}

/** The index that names the files: /sitemaps/1.xml, /sitemaps/2.xml ... */
export function indexXml(siteUrl: string, files: number, lastModified: Date = new Date()): string {
  const rows = Array.from({ length: files }, (_, i) => `<sitemap><loc>${esc(`${siteUrl}/sitemaps/${i + 1}.xml`)}</loc><lastmod>${lastModified.toISOString()}</lastmod></sitemap>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${rows.join("")}</sitemapindex>\n`;
}

/** /sitemaps/<n>.xml -> n (1-based), else null. */
export function fileNumber(name: string): number | null {
  const m = /^(\d{1,4})\.xml$/.exec(name);
  const n = m ? Number(m[1]) : NaN;
  return Number.isInteger(n) && n >= 1 ? n : null;
}
