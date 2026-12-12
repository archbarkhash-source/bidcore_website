// The Tender Connect users list for the admin. Only the signed-in admin may use it; everyone else gets "not found".
//   GET ?q=&show=all|unlinked|trial -> every Tender Connect company account with its programs, members and linked directory company
//   POST {action: link | unlink, accountId, companyId}   (same-site requests only)
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { AdminError } from "@/lib/admin-tenders";
import { listTcUsers, setAccountCompany } from "@/lib/tc-company";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const adminOf = (req: NextRequest): string | null => (isAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value) ? "Admin" : null);

export async function GET(req: NextRequest) {
  if (!adminOf(req)) return json(404, { error: "Not found" });
  try {
    const sp = new URL(req.url).searchParams;
    const s = sp.get("show");
    return json(200, await listTcUsers(sp.get("q") ?? "", s === "unlinked" || s === "trial" ? s : "all"));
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
    if (text.length > 2000) return json(413, { error: "The request is too large." });
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  if (body.action !== "link" && body.action !== "unlink") return json(400, { error: "Unknown action." });
  try {
    await setAccountCompany(String(body.accountId ?? ""), Number(body.companyId), body.action === "link", admin);
    try {
      revalidatePath("/contractor/[slug]", "page");
    } catch {
      /* the public pages refresh by themselves within a few minutes */
    }
    return json(200, { ok: true });
  } catch (e) {
    if (e instanceof AdminError) return json(e.status, { error: e.message, code: e.code });
    return json(503, { error: "The change could not be saved right now. Please try again." });
  }
}
