// One piece of a tender document of a received invitation: GET /api/software/received/<invitationId>/files/<fileId>?chunk=n (raw bytes, at most 4 MB).
import { NextRequest, NextResponse } from "next/server";
import { programCaller, programJson } from "@/lib/software-route";
import { receivedFileChunk } from "@/lib/tc-received";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string; fileId: string }> }) {
  const { id, fileId } = await ctx.params;
  const c = await programCaller(req, "tc:GET received-file", "tc_received_file", 600);
  if ("answer" in c) return c.answer;
  const n = Number(req.nextUrl.searchParams.get("chunk") ?? "0");
  try {
    const bytes = await receivedFileChunk(c.caller, id, fileId, n);
    if (!bytes) {
      await c.log(404, "NOT_FOUND");
      return programJson(404, { error: "No such file.", code: "NOT_FOUND" });
    }
    await c.log(200, "ok");
    return new NextResponse(new Uint8Array(bytes), { status: 200, headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
  } catch {
    await c.log(503, "ERROR");
    return programJson(503, { error: "bidcore.in could not do this right now. Try again later.", code: "UNAVAILABLE" });
  }
}
