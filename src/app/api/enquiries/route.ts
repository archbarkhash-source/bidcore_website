// A signed-in member's enquiry to a listed company.
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { SITE_URL } from "@/lib/bidcore-api";
import { EnquiryError, sendEnquiry } from "@/lib/enquiry";
import { ENQUIRIES_PER_MEMBER_PER_DAY, parseEnquiry } from "@/lib/enquiry-core";
import { allow } from "@/lib/rate-limit";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: NextRequest) {
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return json(403, { error: "This request did not come from this website." });
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) return json(401, { error: "Please sign in first." });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse((await req.text()).slice(0, 5000));
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  const parsed = parseEnquiry(body);
  if (!parsed.ok) return json(400, { error: parsed.message, field: parsed.field });
  // Also stops a burst of simultaneous requests, which the database count alone might let through.
  if (!allow(`enquiry:${userId}`, ENQUIRIES_PER_MEMBER_PER_DAY * 2, 24 * 60 * 60 * 1000)) return json(429, { error: "You have reached today's limit for enquiries. Please try again tomorrow." });
  try {
    await sendEnquiry(userId, parsed.value, SITE_URL);
    return json(200, { ok: true });
  } catch (e) {
    if (e instanceof EnquiryError) return json(e.status, { error: e.message });
    return json(503, { error: "The enquiry could not be sent right now. Please try again." });
  }
}
