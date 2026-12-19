// The admin's side of contact verification. Admin only; everyone else gets "not found". Contacts the admin enters need no code (they are Admin Created); every change is recorded.
//   GET ?company=<id>        -> {company, pocs}
//   GET ?queue=1             -> {queue, usage}   the mobile numbers waiting for a manual check, and the usage figures
//   POST {action: save, company, id?, fullName, designation, department, email, mobile, visible}
//   POST {action: delete, company, id}
//   POST {action: resolve, request, approve, note}   after phoning the number
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { AdminError } from "@/lib/admin-tenders";
import { adminDelete, adminList, adminSave, manualQueue, manualResolve, usageReport } from "@/lib/contact-verify";
import { resyncMemberContact } from "@/lib/contact-sync";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const adminOf = (req: NextRequest): string | null => (isAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value) ? "Admin" : null);

export async function GET(req: NextRequest) {
  if (!adminOf(req)) return json(404, { error: "Not found" });
  try {
    const sp = new URL(req.url).searchParams;
    if (sp.get("queue")) return json(200, { queue: await manualQueue(), usage: await usageReport() });
    if (sp.get("company")) return json(200, await adminList(Number(sp.get("company"))));
    return json(400, { error: "Unknown request." });
  } catch (e) {
    if (e instanceof AdminError) return json(e.status, { error: e.message, code: e.code });
    return json(503, { error: "This is not available right now." });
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
    if (text.length > 5000) return json(413, { error: "The request is too large." });
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  try {
    if (body.action === "save") return json(200, { ok: true, poc: await adminSave(admin, Number(body.company), body.id === undefined || body.id === null ? null : Number(body.id), body) });
    if (body.action === "delete") {
      await adminDelete(admin, Number(body.company), Number(body.id));
      return json(200, { ok: true });
    }
    if (body.action === "resolve") {
      const owner = await manualResolve(admin, Number(body.request), body.approve === true, body.note);
      if (owner) await resyncMemberContact(owner);
      return json(200, { ok: true });
    }
    return json(400, { error: "Unknown action." });
  } catch (e) {
    if (e instanceof AdminError) return json(e.status, { error: e.message, code: e.code });
    return json(503, { error: "This could not be done right now. Please try again." });
  }
}
