import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { redeemLinkCode } from "@/lib/tc-link";
import { TcError } from "@/lib/tc-gateway";

export const dynamic = "force-dynamic";

// A signed-in member types the code the installed Tender Connect showed, and the website account is linked to that company account. { code }
export async function POST(req: NextRequest) {
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return NextResponse.json({ error: "This request did not come from this website." }, { status: 403 });
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  let body: { code?: unknown } = {};
  try {
    const t = await req.text();
    if (t.length > 1000) return NextResponse.json({ error: "Invalid request." }, { status: 413 });
    body = JSON.parse(t || "{}");
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  try {
    const r = await redeemLinkCode(userId, body.code);
    return NextResponse.json({ ok: true, name: r.name }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof TcError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    return NextResponse.json({ error: "This could not be done right now. Please try again." }, { status: 503 });
  }
}
