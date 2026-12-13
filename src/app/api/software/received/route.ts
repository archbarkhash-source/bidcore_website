// Invitations received by the installed program's company: GET /api/software/received?cursor=  -> {items, cursor, more} (see src/lib/tc-received.ts).
import { NextRequest } from "next/server";
import { programCaller, programJson } from "@/lib/software-route";
import { decodeReceivedCursor, receivedInvitations } from "@/lib/tc-received";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const c = await programCaller(req, "tc:GET received", "tc_received", 120);
  if ("answer" in c) return c.answer;
  const cursor = decodeReceivedCursor(req.nextUrl.searchParams.get("cursor"));
  if (cursor === "bad") {
    await c.log(400, "BAD_CURSOR");
    return programJson(400, { error: "That position is not valid. Start again from the beginning.", code: "BAD_CURSOR" });
  }
  try {
    const out = await receivedInvitations(c.caller, cursor);
    await c.log(200, `ok ${out.items.length}`);
    return programJson(200, out);
  } catch {
    await c.log(503, "ERROR");
    return programJson(503, { error: "bidcore.in could not load your invitations right now. Try again later.", code: "UNAVAILABLE" });
  }
}
