import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { TcError, fileStream } from "@/lib/tc-gateway";
import { readableFile, removeTenderFile, webContext } from "@/lib/tc-web";

export const dynamic = "force-dynamic";

const fail = (e: unknown) => (e instanceof TcError ? NextResponse.json({ error: e.message, code: e.code }, { status: e.status }) : NextResponse.json({ error: "Something went wrong." }, { status: 500 }));

// Download a document of one of the signed-in member's tenders, or a quotation attachment a contractor sent.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  try {
    const { fileId } = await params;
    const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
    if (!userId) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    const f = await readableFile(await webContext(userId), fileId);
    const name = f.name.replace(/[^\w.\- ]/g, "_");
    return new Response(fileStream(f), {
      headers: { "Content-Type": f.mime, "Content-Length": String(f.size), "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  try {
    if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return NextResponse.json({ error: "Not allowed from this address." }, { status: 403 });
    const { fileId } = await params;
    const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
    if (!userId) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    await removeTenderFile(await webContext(userId), fileId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
