// The review moderation list for the admin. Only the signed-in admin may use it; everyone else gets "not found".
//   GET ?status=published|hidden&stars=1-5&q=   -> {reviews, total, counts}
//   POST {action: hide | show | delete, id}      (same-site requests only)
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { AdminError } from "@/lib/admin-tenders";
import { adminReviews, deleteReview, setReviewStatus } from "@/lib/reviews";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const adminOf = (req: NextRequest): string | null => (isAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value) ? "Admin" : null);

export async function GET(req: NextRequest) {
  if (!adminOf(req)) return json(404, { error: "Not found" });
  try {
    const sp = new URL(req.url).searchParams;
    return json(200, await adminReviews({ status: sp.get("status") ?? "", stars: Number(sp.get("stars") ?? 0), q: sp.get("q") ?? "" }));
  } catch {
    return json(503, { error: "The reviews are not available right now." });
  }
}

export async function POST(req: NextRequest) {
  const admin = adminOf(req);
  if (!admin) return json(404, { error: "Not found" });
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return json(403, { error: "This request did not come from this website." });
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return json(415, { error: "JSON expected." });
  let b: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 2000) return json(413, { error: "The request is too large." });
    b = JSON.parse(text);
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  try {
    const id = Number(b.id);
    if (b.action === "hide") await setReviewStatus(id, "hidden", admin);
    else if (b.action === "show") await setReviewStatus(id, "published", admin);
    else if (b.action === "delete") await deleteReview(id, admin);
    else return json(400, { error: "Unknown action." });
    return json(200, { ok: true });
  } catch (e) {
    if (e instanceof AdminError) return json(e.status, { error: e.message, code: e.code });
    return json(503, { error: "The change could not be saved right now. Please try again." });
  }
}
