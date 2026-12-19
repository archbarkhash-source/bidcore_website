import { SITE_URL } from "@/lib/bidcore-api";
import { buildSitemapEntries } from "@/lib/sitemap-entries";
import { chunkEntries, indexXml, perFile, urlsetXml } from "@/lib/sitemap-core";

export const revalidate = 3600;

// /sitemap.xml: the whole sitemap while it fits one file, else the index of /sitemaps/1.xml, /sitemaps/2.xml ... Every company, tender and directory page that qualifies is added by itself when the file is rebuilt (hourly).
export async function GET() {
  const files = chunkEntries(await buildSitemapEntries(), perFile());
  const body = files.length === 1 ? urlsetXml(files[0]) : indexXml(SITE_URL, files.length);
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
