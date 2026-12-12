// Reviews of a company. Anyone may read; a signed-in member may add, change or remove their own.
//   GET    ?slug=<company slug>            -> {summary, reviews, mine, canReview, why}
//   POST   {slug, stars: 1-5, comment?}    -> adds the member's review, or replaces the one they gave before
//   DELETE {slug}                          -> removes the member's own review
import { cookies } from "next/headers";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { NextRequest, NextResponse } from "next/server";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { allow } from "@/lib/rate-limit";
import { ReviewError, deleteOwnReview, reviewsFor, saveReview } from "@/lib/reviews";
import { REVIEWS_PER_USER_PER_DAY, parseReview } from "@/lib/reviews-core";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const userOf = async () => readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);

export async function GET(req: NextRequest) {
  try {
    const userId = (await userOf()) ?? null;
    const found = await reviewsFor(new URL(req.url).searchParams.get("slug") ?? "", userId);
    if (!found) return json(404, { error: "This company was not found." });
    // The admin sign-in is separate from a member account, and a review belongs to a member: say so, and point to moderation.
    const admin = !userId && isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
    return json(200, admin ? { ...found, admin: true, why: "You are signed in as the website admin. Reviews are written from a member account." } : found);
  } catch {
    return json(503, { error: "Reviews are not available right now." });
  }
}

async function body(req: NextRequest): Promise<Record<string, unknown> | null> {
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return null;
  try {
    const v = JSON.parse((await req.text()).slice(0, 5000));
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return json(403, { error: "This request did not come from this website." });
  const userId = await userOf();
  if (!userId) return json(401, { error: "Please sign in to review a company." });
  const b = await body(req);
  if (!b) return json(400, { error: "The request is not valid." });
  const parsed = parseReview(b);
  if (!parsed.ok) return json(400, { error: parsed.message, field: parsed.field });
  if (!allow(`review:${userId}`, REVIEWS_PER_USER_PER_DAY, 24 * 60 * 60 * 1000)) return json(429, { error: "You have reached today's limit for reviews. Please try again tomorrow." });
  try {
    await saveReview(userId, typeof b.slug === "string" ? b.slug : "", parsed.value);
    return json(200, { ok: true });
  } catch (e) {
    if (e instanceof ReviewError) return json(e.status, { error: e.message });
    return json(503, { error: "Your review could not be saved right now. Please try again." });
  }
}

export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return json(403, { error: "This request did not come from this website." });
  const userId = await userOf();
  if (!userId) return json(401, { error: "Please sign in first." });
  const b = await body(req);
  if (!b) return json(400, { error: "The request is not valid." });
  try {
    await deleteOwnReview(userId, typeof b.slug === "string" ? b.slug : "");
    return json(200, { ok: true });
  } catch (e) {
    if (e instanceof ReviewError) return json(e.status, { error: e.message });
    return json(503, { error: "Your review could not be removed right now. Please try again." });
  }
}
