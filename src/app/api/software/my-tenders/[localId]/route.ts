// GET /api/software/my-tenders/{local_id}: does bidcore.in hold this tender as published (and at what address)?  DELETE: take it off the website.
import { NextRequest } from "next/server";
import { programCaller, programJson } from "@/lib/software-route";
import { PUBLISH_HOURLY_LIMIT, localIdOk } from "@/lib/site-publish-core";
import { stateFromProgram, withdrawFromProgram } from "@/lib/site-publish";

export const dynamic = "force-dynamic";

async function handle(req: NextRequest, ctx: { params: Promise<{ localId: string }> }, write: boolean) {
  const c = await programCaller(req, `tc:${write ? "DELETE" : "GET"} my-tenders`, write ? "tc_publish" : "tc_publish_state", write ? PUBLISH_HOURLY_LIMIT : 600);
  if ("answer" in c) return c.answer;
  const { localId } = await ctx.params;
  if (!localIdOk(localId)) return programJson(400, { error: "The tender number is not valid.", code: "BAD_REQUEST" });
  const { caller } = c;
  const who = { accountId: caller.accountId, computer: caller.installId ?? caller.machine, trial: caller.trial, licensee: caller.licensee };
  try {
    return programJson(200, write ? await withdrawFromProgram(who, localId) : await stateFromProgram(who, localId));
  } catch {
    await c.log(503, "UNAVAILABLE");
    return programJson(503, { error: "bidcore.in could not be reached right now. Try again later.", code: "UNAVAILABLE" });
  }
}
export const GET = (req: NextRequest, ctx: { params: Promise<{ localId: string }> }) => handle(req, ctx, false);
export const DELETE = (req: NextRequest, ctx: { params: Promise<{ localId: string }> }) => handle(req, ctx, true);
