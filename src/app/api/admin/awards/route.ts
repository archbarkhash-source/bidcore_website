// The awarded government tenders for the admin. Only the signed-in admin may use it; everyone else gets "not found".
//   GET ?status=draft|published&q=&state=&category=   -> {items, total, counts}
//   POST {action: create | update | publish | unpublish | delete, id?, ...fields}   (same-site requests only)
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { AdminError } from "@/lib/admin-tenders";
import { adminAwards, createAward, deleteAward, setAwardStatus, updateAward } from "@/lib/awards";
import { parseAward } from "@/lib/awards-core";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const adminOf = (req: NextRequest): string | null => (isAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value) ? "Admin" : null);

export async function GET(req: NextRequest) {
  if (!adminOf(req)) return json(404, { error: "Not found" });
  try {
    const sp = new URL(req.url).searchParams;
    return json(200, await adminAwards({ status: sp.get("status") ?? "", q: sp.get("q") ?? "", state: sp.get("state") ?? "", category: sp.get("category") ?? "" }));
  } catch {
    return json(503, { error: "The awards are not available right now." });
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
    if (text.length > 20000) return json(413, { error: "The request is too large." });
    b = JSON.parse(text);
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  try {
    const id = Number(b.id);
    let result: unknown = { ok: true };
    if (b.action === "create" || b.action === "update") {
      const parsed = parseAward(b);
      if (!parsed.ok) return json(400, { error: parsed.message, field: parsed.field });
      result = { ok: true, award: b.action === "create" ? await createAward(parsed.value, admin) : await updateAward(id, parsed.value, admin) };
    } else if (b.action === "publish" || b.action === "unpublish") {
      await setAwardStatus(id, b.action === "publish" ? "published" : "draft", admin);
    } else if (b.action === "delete") {
      await deleteAward(id, admin);
    } else return json(400, { error: "Unknown action." });
    revalidatePath("/award-results");
    return json(200, result);
  } catch (e) {
    if (e instanceof AdminError) return json(e.status, { error: e.message, code: e.code });
    return json(503, { error: "The change could not be saved right now. Please try again." });
  }
}
