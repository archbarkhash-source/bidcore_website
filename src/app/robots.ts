import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { isAppHost } from "@/lib/app-host";
import { SITE_URL } from "@/lib/bidcore-api";

export default async function robots(): Promise<MetadataRoute.Robots> {
  // the Tender Connect app address (app.bidcore.in) holds no public pages: the workspace, sign-in and invitation links are for signed-in members and invited companies
  if (isAppHost((await headers()).get("host"))) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: ["/", "/tenders", "/contractors"], disallow: ["/api/", "/admin/", "/my-company", "/settings", "/saved", "/connections", "/login", "/sign-in", "/send-tender-invite", "/invite", "/download/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
