// POST /api/software/my-tenders  {local_id, tender}: the installed Tender Connect program puts one of ITS OWN public tenders on bidcore.in (insert or refresh).
// Only the public whitelist is kept (src/lib/site-publish-core.ts). The row belongs to the caller's company account; nothing here can reach another account's tenders.
import { NextRequest } from "next/server";
import { programCaller, programJson } from "@/lib/software-route";
import { PUBLISH_HOURLY_LIMIT, localIdOk, parsePublication } from "@/lib/site-publish-core";
import { PublishError, publishFromProgram } from "@/lib/site-publish";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const c = await programCaller(req, "tc:POST my-tenders", "tc_publish", PUBLISH_HOURLY_LIMIT);
  if ("answer" in c) return c.answer;
  let body: { local_id?: unknown; tender?: unknown };
  try {
    body = await req.json();
  } catch {
    return programJson(400, { error: "The request is not valid.", code: "BAD_REQUEST" });
  }
  if (!localIdOk(body.local_id)) return programJson(400, { error: "The tender number is not valid.", code: "BAD_REQUEST" });
  const parsed = parsePublication(body.tender);
  if (!parsed.ok) {
    await c.log(400, "BAD_REQUEST");
    return programJson(400, { error: parsed.message, code: "BAD_REQUEST" });
  }
  try {
    const { caller } = c;
    const page = await publishFromProgram({ accountId: caller.accountId, computer: caller.installId ?? caller.machine, trial: caller.trial, licensee: caller.licensee }, body.local_id, parsed.row);
    await c.log(200, "published");
    return programJson(200, page);
  } catch (e) {
    if (e instanceof PublishError) {
      await c.log(e.status, e.code);
      return programJson(e.status, { error: e.message, code: e.code });
    }
    await c.log(503, "UNAVAILABLE");
    return programJson(503, { error: "bidcore.in could not publish this tender right now. Try again later.", code: "UNAVAILABLE" });
  }
}
