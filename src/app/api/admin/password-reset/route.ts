// Forgot password for the website admin. Nobody is signed in here, so every answer is the same whoever asks and wrong guesses are counted like wrong sign-ins.
//   POST {action: "request"}                      -> e-mails a code to the owner's address and says where it went (masked)
//   POST {action: "confirm", code, password}      -> with the right code, saves the new password
import { NextRequest, NextResponse } from "next/server";
import { LOGIN_FAILS_IN_ALL, LOGIN_FAILS_PER_IP, LOGIN_WINDOW_MINUTES } from "@/lib/admin-password-core";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { adminConfigured, ipHashOf } from "@/lib/admin-auth";
import { AdminError, adminAudit, loginThrottled, recordLogin } from "@/lib/admin-tenders";
import { confirmReset, requestReset } from "@/lib/admin-reset";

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
    if (body.action === "request") return json(200, { ok: true, ...(await requestReset()) });
    if (body.action === "confirm") {
      const result = await confirmReset(body.code, body.password);
      if (result === "wrong") {
        await recordLogin(ip, false); // a wrong code counts like a wrong password
        return json(401, { error: "That code is not right. Check the e-mail and try again." });
      }
      if (result === "expired") return json(410, { error: "The code has expired or was used up. Ask for a new one." });
      await adminAudit("Admin", "admin_password_reset", null, null, {});
      return json(200, { ok: true });
    }
    return json(400, { error: "Unknown action." });
  } catch (e) {
    if (e instanceof AdminError) return json(e.status, { error: e.message, code: e.code });
    return json(503, { error: "This is not available right now. Please try again shortly." });
  }
}
