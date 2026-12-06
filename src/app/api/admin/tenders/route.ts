// The tender admin API. Only a signed-in member whose e-mail is in ADMIN_EMAILS may use it; everyone else (and everyone, when ADMIN_EMAILS is unset) gets "not found".
//   GET   -> every tender (published and withdrawn) with what the admin may do to it, and the recent audit entries
//   POST  -> {action: create | update | withdraw | restore | delete, id?, ...fields}   (same-site requests only)
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { isAdminEmail, parseTenderInput, sameOrigin } from "@/lib/admin-tenders-core";
import { AdminError, createTender, deleteTender, listTenders, recentAudit, setStatus, updateTender } from "@/lib/admin-tenders";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const notFound = () => json(404, { error: "Not found" });

/** The admin's e-mail, or null: not signed in, not a member, or not in ADMIN_EMAILS. */
async function adminOf(req: NextRequest): Promise<string | null> {
  const userId = readSessionUserId(req.cookies.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  const user = await db.user.findUnique({ where: { id: userId } }).catch(() => null);
  return user && isAdminEmail(user.email, process.env.ADMIN_EMAILS) ? user.email.toLowerCase() : null;
}

export async function GET(req: NextRequest) {
  if (!(await adminOf(req))) return notFound();
  try {
    return json(200, { tenders: await listTenders(), audit: await recentAudit() });
  } catch {
    return json(503, { error: "The tender list is not available right now." });
  }
}

export async function POST(req: NextRequest) {
  const admin = await adminOf(req);
  if (!admin) return notFound();
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return json(403, { error: "This request did not come from this website." });
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return json(415, { error: "JSON expected." });
  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 60000) return json(413, { error: "The request is too large." });
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  const action = typeof body.action === "string" ? body.action : "";
  const id = Number(body.id);
  try {
    let result: unknown = null;
    if (action === "create" || action === "update") {
      const p = parseTenderInput(body);
      if (!p.ok) return json(400, { error: p.message, field: p.field });
      result = action === "create" ? await createTender(p.value, admin) : await updateTender(idOf(id), p.value, admin);
    } else if (action === "withdraw" || action === "restore") {
      result = await setStatus(idOf(id), action === "withdraw" ? "withdrawn" : "published", admin);
    } else if (action === "delete") {
      await deleteTender(idOf(id), admin);
    } else {
      return json(400, { error: "Unknown action." });
    }
    try {
      revalidatePath("/tenders");
      revalidatePath("/tenders/[slug]", "page");
    } catch {
      /* the public pages refresh by themselves within a minute */
    }
    return json(200, { ok: true, tender: result });
  } catch (e) {
    if (e instanceof AdminError) return json(e.status, { error: e.message, code: e.code });
    return json(503, { error: "The change could not be saved right now. Please try again." });
  }
}

function idOf(n: number): number {
  if (!Number.isInteger(n) || n < 1) throw new AdminError(400, "BAD_ID", "Choose a tender.");
  return n;
}
