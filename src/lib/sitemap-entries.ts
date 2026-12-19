import "server-only";
import { chunkEntries, perFile, type SitemapEntry } from "@/lib/sitemap-core";
import { SITE_URL } from "@/lib/bidcore-api";
import { getTenderSitemap } from "@/lib/site-tenders";
import { CONTRACTOR_CATEGORIES } from "@/lib/contractor-categories";
import { PRODUCT_PAGES } from "@/lib/product-pages";
import { SOLUTIONS } from "@/lib/solutions";
import { GUIDE_PAGES } from "@/lib/guide-pages";
import { directorySitemap } from "@/lib/directory";
import { db } from "@/lib/db";
import { awardsSitemap } from "@/lib/awards";
import { loadSeo } from "@/lib/seo-directory";
import { sitemapPaths } from "@/lib/seo-directory-core";

// Every address of the sitemap (the files are cut from this list: sitemap-core.ts, app/sitemap.xml, app/sitemaps).
// Only approved public content that answers 200 itself: the landing page, products and solutions, every PUBLISHED public tender, the contractor directory (each LISTED
// company's page), and listed professionals and equipment. Drafts, withdrawn / private tenders, unlisted profiles, forms, sign-in, the
// invitation portal, dashboards, the not-yet-public /software page and pages that only redirect elsewhere (/states, /cities ...) are never listed.
export async function buildSitemapEntries(): Promise<SitemapEntry[]> {
  const now = new Date();
  const pages: SitemapEntry[] = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/tenders`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/products`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/solutions`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    ...SOLUTIONS.map((x) => ({ url: `${SITE_URL}/solutions/${x.slug}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...GUIDE_PAGES.map((g) => ({ url: `${SITE_URL}/software/${g.slug}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${SITE_URL}/about`, lastModified: now, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE_URL}/faq`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/request-demo`, lastModified: now, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE_URL}/live-demo`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/help`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE_URL}/explore`, lastModified: now, changeFrequency: "weekly", priority: 0.5 },
    { url: `${SITE_URL}/professionals`, lastModified: now, changeFrequency: "weekly", priority: 0.5 },
    { url: `${SITE_URL}/equipment`, lastModified: now, changeFrequency: "weekly", priority: 0.5 },
    ...PRODUCT_PAGES.map((p) => ({
      url: `${SITE_URL}/products/${p.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: p.availability === "available" ? 0.8 : 0.5,
    })),
    { url: `${SITE_URL}/pricing`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/compare-takeoff-estimating-software`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/contractors`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/free-listing`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    ...CONTRACTOR_CATEGORIES.map((c) => ({ url: `${SITE_URL}/contractors/${c.slug}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.5 })),
  ];
  // The directory's search-engine pages (states, cities, trades and their combinations): only pages with enough listed companies (seo-directory-core.ts).
  pages.push({ url: `${SITE_URL}/specialty-contractors`, lastModified: now, changeFrequency: "weekly", priority: 0.5 });
  pages.push({ url: `${SITE_URL}/contractors/trade`, lastModified: now, changeFrequency: "weekly", priority: 0.7 });
  for (const path of sitemapPaths((await loadSeo()).pages)) pages.push({ url: `${SITE_URL}${path}`, lastModified: now, changeFrequency: "weekly", priority: path.split("/").length > 4 ? 0.6 : 0.7 });
  // Tender award results: the list and each published award.
  pages.push({ url: `${SITE_URL}/award-results`, lastModified: now, changeFrequency: "daily", priority: 0.7 });
  for (const a of await awardsSitemap()) pages.push({ url: `${SITE_URL}/award-results/${a.slug}`, lastModified: a.updatedAt, changeFrequency: "monthly", priority: 0.5 });
  // Contractor directory: one page per LISTED company (directory companies and members who chose to be listed).
  for (const c of await directorySitemap()) pages.push({ url: `${SITE_URL}/contractor/${c.slug}`, lastModified: c.updatedAt, changeFrequency: "weekly", priority: 0.6 });
  // Professionals and equipment owners who listed themselves (unlisted ones are left out).
  const listings = await db.memberListing.findMany({ where: { listed: true }, select: { slug: true, kind: true, updatedAt: true }, take: 45000 }).catch(() => []);
  for (const l of listings)
    if (l.kind === "professional" || l.kind === "equipment")
      pages.push({ url: `${SITE_URL}/${l.kind === "professional" ? "professionals" : "equipment"}/${l.slug}`, lastModified: l.updatedAt, changeFrequency: "weekly", priority: 0.4 });
  const res = await getTenderSitemap();
  if (res.ok) {
    for (const t of res.data.items) {
      pages.push({
        url: `${SITE_URL}/tenders/${t.slug}`,
        lastModified: t.lastmod ? new Date(t.lastmod) : now,
        changeFrequency: t.status === "open" ? "daily" : "monthly",
        priority: t.status === "open" ? 0.8 : 0.3,
      });
    }
  }
  return pages;
}

/** How big the whole sitemap is: the addresses, and the files they are cut into (one until it passes the limit). */
export async function sitemapStats(): Promise<{ urls: number; files: number; perFile: number }> {
  const all = await buildSitemapEntries();
  return { urls: all.length, files: chunkEntries(all, perFile()).length, perFile: perFile() };
}
