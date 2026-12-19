// A member's points of contact (POCs) and their verification. Only the signed-in owner can reach their own; with CONTACT_VERIFICATION off every answer is "not found".
//   GET                                   -> {pocs, whatsapp, manualPending, departments}
//   POST {action: add | update | delete | consent | visible, ...}
//   POST {action: send_email, id} / {action: confirm_email, id, code} / {action: start_mobile, id} / {action: request_manual, id}
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { allow } from "@/lib/rate-limit";
import { DEPARTMENTS } from "@/lib/contact-verify-core";
import { VerifyError, addPoc, confirmEmailCode, deletePoc, listOwn, manualPending, needsPrimaryVerification, requestManual, sendEmailCode, setConsent, setVisible, startMobile, updatePoc, verificationOn, whatsappOn } from "@/lib/contact-verify";
import { resyncMemberContact } from "@/lib/contact-sync";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const userOf = async () => readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);

export async function GET() {
  if (!verificationOn()) return json(404, { error: "Not found" });
  const userId = await userOf();
  if (!userId) return json(401, { error: "Please sign in first." });
  try {
    return json(200, { pocs: await listOwn(userId), whatsapp: whatsappOn(), manualPending: await manualPending(userId), departments: DEPARTMENTS, newCompany: await needsPrimaryVerification(userId) });
  } catch {
    return json(503, { error: "Your contacts are not available right now." });
  }
}

export async function POST(req: NextRequest) {
  if (!verificationOn()) return json(404, { error: "Not found" });
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return json(403, { error: "This request did not come from this website." });
  const userId = await userOf();
  if (!userId) return json(401, { error: "Please sign in first." });
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return json(415, { error: "JSON expected." });
  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 5000) return json(413, { error: "The request is too large." });
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  if (!allow(`poc:${userId}`, 60, 60 * 60 * 1000)) return json(429, { error: "Too many requests. Please try again later." });
  const id = Number(body.id);
  try {
    switch (body.action) {
      case "add": {
        const poc = await addPoc(userId, body);
        if (poc.isPrimary) await resyncMemberContact(userId);
        return json(200, { ok: true, poc });
      }
      case "update": {
        const poc = await updatePoc(userId, id, body);
        await resyncMemberContact(userId); // a changed primary contact is no longer shown until it is verified again
        return json(200, { ok: true, poc });
      }
      case "delete":
        await deletePoc(userId, id);
        return json(200, { ok: true });
      case "consent":
        return json(200, { ok: true, poc: await setConsent(userId, id, body.agree === true) });
      case "visible":
        return json(200, { ok: true, poc: await setVisible(userId, id, body.visible === true) });
      case "send_email":
        return json(200, { ok: true, ...(await sendEmailCode(userId, id)) });
      case "confirm_email": {
        const poc = await confirmEmailCode(userId, id, body.code);
        await resyncMemberContact(userId);
        return json(200, { ok: true, poc });
      }
      case "start_mobile":
        return json(200, { ok: true, ...(await startMobile(userId, id)) });
      case "request_manual":
        await requestManual(userId, id);
        return json(200, { ok: true });
      default:
        return json(400, { error: "Unknown action." });
    }
  } catch (e) {
    if (e instanceof VerifyError) return json(e.status, { error: e.message, code: e.code });
    return json(503, { error: "That could not be done right now. Please try again." });
  }
}
