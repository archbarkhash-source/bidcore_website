import "server-only";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { WEB_APP_OPEN } from "@/lib/app-host";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { TcError } from "@/lib/tc-gateway";
import { webContext, type WebContext } from "@/lib/tc-web";

// Shared by the /api/workspace routes: the signed-in member, same-site check for changes, and TcError -> JSON.
export async function withMember(req: NextRequest, run: (ctx: WebContext, userId: string) => Promise<unknown>, opts: { change?: boolean } = {}): Promise<NextResponse> {
  if (!WEB_APP_OPEN) return NextResponse.json({ error: "Tender Connect on the web is coming soon.", code: "COMING_SOON" }, { status: 503 });
  try {
    if (opts.change && !sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return NextResponse.json({ error: "Not allowed from this address." }, { status: 403 });
    const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
    if (!userId) return NextResponse.json({ error: "Please sign in first.", code: "SIGNED_OUT" }, { status: 401 });
    const ctx = await webContext(userId);
    const out = await run(ctx, userId);
    return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof TcError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
