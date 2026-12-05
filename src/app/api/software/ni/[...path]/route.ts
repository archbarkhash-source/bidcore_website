// Network Intelligence gateway for Bidcore's own installed program (step 1: access check only). Routes (relative to /api/software/ni):
//   GET access     {ok, licensee, licenceId, features}   - the program asks whether this activation may use Network Intelligence
// Every call needs the program's access token. The program must hold a SIGNED licence that lists the feature `network-intel` (src/lib/ni-core.ts): a customer's
// licence, a trial or an unknown route all answer 404, so nothing here announces itself. Later steps add identity resolution and selective sync under this prefix.
import { NextRequest, NextResponse } from "next/server";
import { authenticate, clientIpHash, logCall, underHourlyLimit } from "@/lib/software-gateway";
import { NI_LIMITS, networkIntelEntitled } from "@/lib/ni-core";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path: string[] }> };
const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const notFound = () => json(404, { error: "Not found" });

async function handle(req: NextRequest, ctx: Ctx, method: string) {
  const { path } = await ctx.params;
  const ipHash = clientIpHash(req.headers);
  const endpoint = `ni:${method} ${path[0] ?? ""}`.slice(0, 60);
  try {
    const auth = await authenticate(req.headers);
    if (!auth.ok) {
      await logCall({ endpoint, status: auth.refusal.status, activationId: auth.caller?.activationId, licenceId: auth.caller?.licenceId, ipHash, detail: auth.refusal.code });
      return json(auth.refusal.status, { error: auth.refusal.message, code: auth.refusal.code });
    }
    const caller = auth.caller;
    const log = (status: number, detail: string) => logCall({ endpoint, status, activationId: caller.activationId, licenceId: caller.licenceId, ipHash, detail });
    if (!networkIntelEntitled(caller)) {
      await log(404, "NOT_ENTITLED");
      return notFound();
    }
    if (!(await underHourlyLimit(caller, endpoint, NI_LIMITS.callsPerActivationPerHour))) {
      await log(429, "RATE_LIMITED");
      return json(429, { error: "Too many requests. Try again later.", code: "RATE_LIMITED" });
    }
    if (method === "GET" && path.length === 1 && path[0] === "access") {
      await log(200, "ok");
      return json(200, { ok: true, licensee: caller.licensee, licenceId: caller.licenceId, features: caller.features });
    }
    await log(404, "UNKNOWN_ROUTE");
    return notFound();
  } catch {
    return json(503, { error: "Not available right now. Try again later.", code: "UNAVAILABLE" });
  }
}

export const GET = (req: NextRequest, ctx: Ctx) => handle(req, ctx, "GET");
export const POST = (req: NextRequest, ctx: Ctx) => handle(req, ctx, "POST");
export const PUT = (req: NextRequest, ctx: Ctx) => handle(req, ctx, "PUT");
export const DELETE = (req: NextRequest, ctx: Ctx) => handle(req, ctx, "DELETE");
