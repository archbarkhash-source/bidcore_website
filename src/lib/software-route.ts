import "server-only";
// The start of every /api/software route that is its own file (not the catch-all): checks the program's access token, that the program includes tender invitations, and the hourly
// limit of a group; returns the company account of the caller, or the answer to send back. Same checks, wording and logging as the catch-all (api/software/[...path]/route.ts).
import { NextRequest, NextResponse } from "next/server";
import { DIRECTORY_PRODUCTS } from "@/lib/software-licence-core";
import { authenticate, clientIpHash, logCall, underHourlyLimit } from "@/lib/software-gateway";
import { accountFor, type CompanyCaller } from "@/lib/tc-account";

export const programJson = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function programCaller(req: NextRequest, endpoint: string, group: string, perHour: number): Promise<{ caller: CompanyCaller; log: (status: number, detail: string) => Promise<void> } | { answer: NextResponse }> {
  const ipHash = clientIpHash(req.headers);
  const auth = await authenticate(req.headers);
  if (!auth.ok) {
    await logCall({ endpoint, status: auth.refusal.status, activationId: auth.caller?.activationId, licenceId: auth.caller?.licenceId, ipHash, detail: auth.refusal.code });
    return { answer: programJson(auth.refusal.status, { error: auth.refusal.message, code: auth.refusal.code }) };
  }
  const base = auth.caller;
  const log = (status: number, detail: string) => logCall({ endpoint, status, activationId: base.activationId, licenceId: base.licenceId, ipHash, detail });
  if (!DIRECTORY_PRODUCTS.has(base.product)) {
    await log(403, "NOT_INCLUDED");
    return { answer: programJson(403, { error: "Tender invitations are not part of this program.", code: "NOT_INCLUDED" }) };
  }
  if (!(await underHourlyLimit(base, group, perHour))) {
    await log(429, "RATE_LIMITED");
    return { answer: programJson(429, { error: "Too many requests. Try again in an hour.", code: "RATE_LIMITED" }) };
  }
  await logCall({ endpoint: group, status: 100, activationId: base.activationId, licenceId: base.licenceId, ipHash });
  return { caller: await accountFor(base), log };
}
