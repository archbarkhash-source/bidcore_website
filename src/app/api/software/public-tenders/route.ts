// Public tenders for the installed Tender Connect program: GET /api/software/public-tenders?q=&category=&state=&city=&page=
// Same records and same functions as www.bidcore.in/tenders (src/lib/site-tenders.ts, the site_tenders table; public data only), read with the program's access token so the program talks to bidcore.in and nowhere else.
import { NextRequest, NextResponse } from "next/server";
import { getTenders } from "@/lib/site-tenders";
import { DIRECTORY_PRODUCTS } from "@/lib/software-licence-core";
import { PUBLIC_TENDER_HOURLY_LIMIT, brief } from "@/lib/software-public-tenders";
import { authenticate, clientIpHash, logCall, underHourlyLimit } from "@/lib/software-gateway";

export const dynamic = "force-dynamic";
const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest) {
  const ipHash = clientIpHash(req.headers);
  const auth = await authenticate(req.headers);
  if (!auth.ok) {
    await logCall({ endpoint: "tc:GET public-tenders", status: auth.refusal.status, activationId: auth.caller?.activationId, licenceId: auth.caller?.licenceId, ipHash, detail: auth.refusal.code });
    return json(auth.refusal.status, { error: auth.refusal.message, code: auth.refusal.code });
  }
  const caller = auth.caller;
  if (!DIRECTORY_PRODUCTS.has(caller.product)) return json(403, { error: "Public tenders are not part of this program.", code: "NOT_INCLUDED" });
  if (!(await underHourlyLimit(caller, "tc_public", PUBLIC_TENDER_HOURLY_LIMIT))) return json(429, { error: "Too many requests. Try again in an hour.", code: "RATE_LIMITED" });
  await logCall({ endpoint: "tc_public", status: 100, activationId: caller.activationId, licenceId: caller.licenceId, ipHash });

  const sp = req.nextUrl.searchParams;
  const params: Record<string, string | undefined> = {};
  for (const k of ["q", "category", "state", "city", "status", "sort"]) {
    const v = sp.get(k);
    if (v) params[k] = v.slice(0, 100);
  }
  const page = Math.min(Math.max(parseInt(sp.get("page") ?? "1", 10) || 1, 1), 200);
  params.page = String(page);
  params.page_size = String(Math.min(Math.max(parseInt(sp.get("page_size") ?? "15", 10) || 15, 1), 30));
  try {
    const r = await getTenders(params);
    if (!r.ok) return json(503, { error: "bidcore.in could not load public tenders right now. Try again later.", code: "UNAVAILABLE" });
    const out = r.data;
    return json(200, { items: out.items.map(brief), total: out.total, page: out.page, page_size: out.page_size, pages: Math.max(1, Math.ceil(out.total / out.page_size)) });
  } catch {
    return json(503, { error: "bidcore.in could not load public tenders right now. Try again later.", code: "UNAVAILABLE" });
  }
}
