// One public tender for the installed program: GET /api/software/public-tenders/<slug> (see ../route.ts).
import { NextRequest, NextResponse } from "next/server";
import { getTender } from "@/lib/site-tenders";
import { DIRECTORY_PRODUCTS } from "@/lib/software-licence-core";
import { authenticate, clientIpHash, logCall, underHourlyLimit } from "@/lib/software-gateway";
import { PUBLIC_TENDER_HOURLY_LIMIT, brief } from "@/lib/software-public-tenders";

export const dynamic = "force-dynamic";
const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!/^[A-Za-z0-9._-]{1,200}$/.test(slug)) return json(400, { error: "That tender address is not valid.", code: "BAD_REQUEST" });
  const ipHash = clientIpHash(req.headers);
  const auth = await authenticate(req.headers);
  if (!auth.ok) {
    await logCall({ endpoint: "tc:GET public-tender", status: auth.refusal.status, activationId: auth.caller?.activationId, licenceId: auth.caller?.licenceId, ipHash, detail: auth.refusal.code });
    return json(auth.refusal.status, { error: auth.refusal.message, code: auth.refusal.code });
  }
  const caller = auth.caller;
  if (!DIRECTORY_PRODUCTS.has(caller.product)) return json(403, { error: "Public tenders are not part of this program.", code: "NOT_INCLUDED" });
  if (!(await underHourlyLimit(caller, "tc_public", PUBLIC_TENDER_HOURLY_LIMIT))) return json(429, { error: "Too many requests. Try again in an hour.", code: "RATE_LIMITED" });
  await logCall({ endpoint: "tc_public", status: 100, activationId: caller.activationId, licenceId: caller.licenceId, ipHash });
  try {
    const r = await getTender(slug);
    if (!r.ok) return r.status === 404 ? json(404, { error: "This tender is not listed on bidcore.in.", code: "NOT_FOUND" }) : json(503, { error: "bidcore.in could not load this tender right now. Try again later.", code: "UNAVAILABLE" });
    const t = r.data;
    return json(200, {
      ...brief(t), eligibility: t.eligibility ?? null, clarification_deadline: t.clarification_deadline ?? null, site_visit_date: t.site_visit_date ?? null,
      closing_time: t.closing_time ?? null, bid_security: t.bid_security ?? null, etender_url: t.etender_url ?? null, official_url: t.official_url ?? null, required_documents: t.required_documents ?? [],
    });
  } catch {
    return json(404, { error: "This tender is not listed on bidcore.in.", code: "NOT_FOUND" });
  }
}
