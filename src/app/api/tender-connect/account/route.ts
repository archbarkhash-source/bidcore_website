import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { createMemberLinkCode, startWebAccount } from "@/lib/tc-link";
import { TcError } from "@/lib/tc-gateway";

export const dynamic = "force-dynamic";

// The signed-in member's Tender Connect company account.   POST { action: "start" }  starts one on the web (the member becomes its owner)
//                                                          POST { action: "code" }   makes a one-time code to type into an installed program, which then joins this account
export async function POST(req: NextRequest) {
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return NextResponse.json({ error: "This request did not come from this website." }, { status: 403 });
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  let action = "";
  try {
    const t = await req.text();
    if (t.length > 1000) return NextResponse.json({ error: "Invalid request." }, { status: 413 });
    action = String((JSON.parse(t || "{}") as { action?: unknown }).action ?? "");
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  try {
    if (action === "start") {
      const user = await db.user.findUnique({ where: { id: userId }, select: { companyName: true, name: true } });
      const company = await db.memberCompany.findUnique({ where: { userId }, select: { companyName: true } });
      await startWebAccount(userId, company?.companyName || user?.companyName || user?.name || null);
      return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    }
    if (action === "code") return NextResponse.json({ ok: true, ...(await createMemberLinkCode(userId)) }, { headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (e) {
    if (e instanceof TcError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    return NextResponse.json({ error: "This could not be done right now. Please try again." }, { status: 503 });
  }
}
