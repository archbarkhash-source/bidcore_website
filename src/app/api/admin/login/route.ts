// The admin signs in here with the user ID (default "Admin") and the password. No member account is involved.
// Wrong attempts are counted per network address and in all, and the answer never says which of the two was wrong.
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, ADMIN_SESSION_SECONDS, LOGIN_FAILS_IN_ALL, LOGIN_FAILS_PER_IP, LOGIN_WINDOW_MINUTES, adminCredentialsOk, makeAdminSession } from "@/lib/admin-password-core";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { adminConfigured, ipHashOf } from "@/lib/admin-auth";
import { loginThrottled, recordLogin } from "@/lib/admin-tenders";
import { currentPasswordHash } from "@/lib/admin-reset";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: NextRequest) {
  if (!adminConfigured()) return json(404, { error: "Not found" });
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return json(403, { error: "This request did not come from this website." });
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return json(415, { error: "JSON expected." });
  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 2000) return json(413, { error: "The request is too large." });
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  const ip = ipHashOf(req.headers);
  try {
    if (await loginThrottled(ip, LOGIN_FAILS_PER_IP, LOGIN_FAILS_IN_ALL, LOGIN_WINDOW_MINUTES)) return json(429, { error: `Too many wrong attempts. Try again in ${LOGIN_WINDOW_MINUTES} minutes.` });
    const ok = adminCredentialsOk(body.user_id, body.password, { ADMIN_USER_ID: process.env.ADMIN_USER_ID, ADMIN_PASSWORD_HASH: await currentPasswordHash() });
    await recordLogin(ip, ok);
    if (!ok) return json(401, { error: "Wrong user ID or password." });
  } catch {
    return json(503, { error: "Sign-in is not available right now. Please try again shortly." });
  }
  const res = json(200, { ok: true });
  res.cookies.set(ADMIN_COOKIE, makeAdminSession(process.env.SESSION_SECRET as string), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: ADMIN_SESSION_SECONDS });
  return res;
}
