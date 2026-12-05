// Network Intelligence gateway for Bidcore's own installed program. Routes (relative to /api/software/ni):
//   GET  access                                  {ok, licensee, licenceId, features}
//   Step 2, the canonical company identity (a mapping over the existing records; see src/lib/ni-identity.ts):
//   POST identities/resolve                      {facts}  -> exact matches / candidates / conflicts (writes nothing)
//   POST identities                              {facts, origin_source, origin_ref?}  -> creates, or returns the identity an EXACT identifier points at
//   GET  identities | identities/review | identities/{id}
//   POST identities/discover                     {registry?}  sweeps member companies, directory and (link-only) the registry
//   POST identities/{id}/identifiers | names | attributes | relations | unmerge
//   POST identities/merge                        {from, to, note}
//   POST links/{id}/decision                     {action: confirm | reject | reverse, note, registration_source?}
//   POST links/from-record                       {source_system, source_id, origin_source}  "this record is a different company"
// Every call needs the program's access token. The program must hold a SIGNED licence that lists the feature `network-intel` (src/lib/ni-core.ts): a customer's
// licence, a trial or an unknown route all answer 404, so nothing here announces itself. No answer ever contains a phone, e-mail, address or internal note of a record.
import { NextRequest, NextResponse } from "next/server";
import { authenticate, clientIpHash, logCall, underHourlyLimit } from "@/lib/software-gateway";
import { NI_LIMITS, networkIntelEntitled } from "@/lib/ni-core";
import {
  NiError,
  addIdentifierTo,
  addNameTo,
  createIdentity,
  decideLink,
  discover,
  getIdentity,
  identityFromRecord,
  listIdentities,
  mergeIdentities,
  resolveFacts,
  reviewQueue,
  setAttribute,
  setRelation,
  unmerge,
} from "@/lib/ni-identity";
import type { Facts } from "@/lib/ni-identity-core";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Ctx = { params: Promise<{ path: string[] }> };
const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const notFound = () => json(404, { error: "Not found" });

const str = (v: unknown, max = 300): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
function factsOf(b: Record<string, unknown>): Facts {
  const f = (b.facts ?? b) as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 50) : []);
  return {
    legalName: str(f.legal_name),
    tradingName: str(f.trading_name) || null,
    state: str(f.state, 100) || null,
    cin: str(f.cin, 30) || null,
    gstins: list(f.gstins),
    pans: list(f.pans),
    domain: str(f.domain ?? f.website, 200) || null,
  };
}

async function readBody(req: NextRequest): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > 30000) throw new NiError(413, "TOO_LARGE", "The request is too large.");
  if (!text.trim()) return {};
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    throw new NiError(400, "BAD_JSON", "The body is not valid JSON.");
  }
}

async function dispatch(method: string, path: string[], req: NextRequest, actor: string): Promise<NextResponse | null> {
  const [a, b, c] = path;
  if (method === "GET" && a === "access" && path.length === 1) return null; // answered by the caller (needs the caller)
  if (a === "identities") {
    if (method === "GET" && path.length === 1) return json(200, { identities: await listIdentities() });
    if (method === "GET" && b === "review" && path.length === 2) return json(200, { proposals: await reviewQueue() });
    if (method === "POST" && b === "resolve" && path.length === 2) return json(200, await resolveFacts(factsOf(await readBody(req))));
    if (method === "POST" && b === "discover" && path.length === 2) {
      const body = await readBody(req);
      return json(200, await discover(actor, { registry: body.registry === true }));
    }
    if (method === "POST" && b === "merge" && path.length === 2) {
      const body = await readBody(req);
      return json(200, await mergeIdentities(str(body.from, 80), str(body.to, 80), str(body.note, 500), actor));
    }
    if (method === "POST" && path.length === 1) {
      const body = await readBody(req);
      const r = await createIdentity({ facts: factsOf(body), originSource: str(body.origin_source, 60), originRef: str(body.origin_ref, 200) || null }, actor);
      return json(r.created ? 201 : 200, r);
    }
    if (method === "GET" && b && path.length === 2) return json(200, await getIdentity(b));
    if (method === "POST" && b && c && path.length === 3) {
      const body = await readBody(req);
      if (c === "identifiers") {
        await addIdentifierTo(b, str(body.kind, 20), str(body.value, 60), body.verified === true, str(body.source, 200) || "staff", actor);
        return json(200, await getIdentity(b));
      }
      if (c === "names") {
        await addNameTo(b, str(body.name), str(body.kind, 20) as "legal", str(body.source, 200) || "staff", actor);
        return json(200, await getIdentity(b));
      }
      if (c === "attributes") {
        await setAttribute(b, str(body.attribute, 40), body.value !== false, str(body.source, 200), str(body.note, 500) || null, actor);
        return json(200, await getIdentity(b));
      }
      if (c === "relations") {
        await setRelation(b, str(body.child, 80), str(body.kind, 30), str(body.source, 200) || "staff", actor);
        return json(200, await getIdentity(b));
      }
      if (c === "unmerge") return json(200, await unmerge(b, actor));
    }
  }
  if (a === "links" && method === "POST") {
    if (b === "from-record" && path.length === 2) {
      const body = await readBody(req);
      return json(201, await identityFromRecord(str(body.source_system, 40), str(body.source_id, 80), str(body.origin_source, 60), actor));
    }
    if (b && c === "decision" && path.length === 3) {
      const body = await readBody(req);
      return json(200, await decideLink(b, str(body.action, 20), str(body.note, 500) || null, actor, str(body.registration_source, 60) || undefined));
    }
  }
  return notFound();
}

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
    try {
      const r = await dispatch(method, path, req, `lic:${caller.licenceId}`);
      const res = r ?? notFound();
      await log(res.status, path.join("/").slice(0, 80));
      return res;
    } catch (e) {
      if (e instanceof NiError) {
        await log(e.status, e.code);
        return json(e.status, { error: e.message, code: e.code, ...(e.extra ? { details: e.extra } : {}) });
      }
      throw e;
    }
  } catch {
    return json(503, { error: "Not available right now. Try again later.", code: "UNAVAILABLE" });
  }
}

export const GET = (req: NextRequest, ctx: Ctx) => handle(req, ctx, "GET");
export const POST = (req: NextRequest, ctx: Ctx) => handle(req, ctx, "POST");
export const PUT = (req: NextRequest, ctx: Ctx) => handle(req, ctx, "PUT");
export const DELETE = (req: NextRequest, ctx: Ctx) => handle(req, ctx, "DELETE");
