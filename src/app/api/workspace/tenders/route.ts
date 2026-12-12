import { NextRequest } from "next/server";
import { withMember } from "@/lib/tc-web-http";
import { createTender, listTenders } from "@/lib/tc-web";

export const dynamic = "force-dynamic";

// The signed-in member's tenders (GET) and a new tender (POST).
export const GET = (req: NextRequest) => withMember(req, async (ctx) => ({ tenders: await listTenders(ctx), mayWrite: ctx.mayWrite }));

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const s = (k: string) => (typeof body?.[k] === "string" ? (body[k] as string) : undefined);
  return withMember(
    req,
    (ctx) => createTender(ctx, { title: s("title") ?? "", projectName: s("projectName"), trade: s("trade"), location: s("location"), description: s("description"), dueAt: s("dueAt"), currency: s("currency") }),
    { change: true },
  );
}
