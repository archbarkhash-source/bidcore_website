// Profile completion for the admin, and the e-mails that ask companies to finish their profile or invite new ones. Admin only; everyone else gets "not found".
//   GET ?q=&letter=&type=&state=&city=&below=100&sort=least|most|name|name_desc|city|state|type|newest|oldest -> {rows, total, all, average, bands}
//   POST {action: "request", ids, note}  -> e-mails the chosen companies what is missing
//   POST {action: "invite", emails, note} -> invites new companies to Tender Connect in Bidcore's name
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { AdminError } from "@/lib/admin-tenders";
import { SITE_URL } from "@/lib/bidcore-api";
import { adminInvite, completionReport, requestCompletion } from "@/lib/admin-completion";
import { cleanNote } from "@/lib/invite-core";
import { parseCompanyFilter } from "@/lib/admin-companies-core";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const adminOf = (req: NextRequest): string | null => (isAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value) ? "Admin" : null);

export async function GET(req: NextRequest) {
  if (!adminOf(req)) return json(404, { error: "Not found" });
  try {
    const sp = new URL(req.url).searchParams;
    const sort = sp.get("sort");
    return json(200, await completionReport(parseCompanyFilter(sp), Number(sp.get("below") ?? 100), sort === "most" ? "most" : sort && sort !== "least" ? "filter" : "least"));
  } catch {
    return json(503, { error: "The list is not available right now." });
  }
}

export async function POST(req: NextRequest) {
  const admin = adminOf(req);
  if (!admin) return json(404, { error: "Not found" });
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return json(403, { error: "This request did not come from this website." });
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return json(415, { error: "JSON expected." });
  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 10000) return json(413, { error: "The request is too large." });
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  try {
    if (body.action === "request") {
      const ids = Array.isArray(body.ids) ? body.ids.map(Number) : [];
      return json(200, { ok: true, ...(await requestCompletion(ids, cleanNote(body.note), admin, SITE_URL)) });
    }
    if (body.action === "invite") return json(200, { ok: true, ...(await adminInvite(body.emails, cleanNote(body.note), admin, SITE_URL)) });
    return json(400, { error: "Unknown action." });
  } catch (e) {
    if (e instanceof AdminError) return json(e.status, { error: e.message, code: e.code });
    return json(503, { error: "The e-mails could not be sent right now. Please try again." });
  }
}
