import { NextResponse, type NextRequest } from "next/server";
import { appHostRoute } from "@/lib/app-host";

// Runs before the page. Only does anything for the Tender Connect app address (app.bidcore.in) and the old /workspace address on www; see src/lib/app-host.ts.
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const r = appHostRoute(req.headers.get("host"), pathname, search, req.method);
  if (r.kind === "redirect") return NextResponse.redirect(r.url, r.permanent ? 308 : 307);
  if (r.kind === "rewrite") {
    const url = req.nextUrl.clone();
    url.pathname = r.path;
    return NextResponse.rewrite(url);
  }
  return NextResponse.next();
}

// Not the build files, and not anything with a file extension (images, favicon, robots.txt, sitemap.xml)
export const config = { matcher: ["/((?!_next/|.*\\..*).*)"] };
