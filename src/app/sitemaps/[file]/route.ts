import { buildSitemapEntries } from "@/lib/sitemap-entries";
import { chunkEntries, fileNumber, perFile, urlsetXml } from "@/lib/sitemap-core";

export const revalidate = 3600;

// /sitemaps/<n>.xml: the n-th file of the sitemap, once /sitemap.xml has become an index. With a sitemap that still fits one file only /sitemap.xml exists (these addresses are 404).
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const n = fileNumber((await params).file);
  const files = chunkEntries(await buildSitemapEntries(), perFile());
  if (!n || files.length < 2 || n > files.length) return new Response("Not found", { status: 404 });
  return new Response(urlsetXml(files[n - 1]), { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } }); // built once an hour, not on every request
}
