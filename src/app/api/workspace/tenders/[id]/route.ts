import { NextRequest, NextResponse } from "next/server";
import { withMember } from "@/lib/tc-web-http";
import { closeTender, getTender, inviteCompanies } from "@/lib/tc-web";
import { TcError } from "@/lib/tc-gateway";

export const dynamic = "force-dynamic";

// One tender with its invitations and the quotations received (GET); invite companies or close it (POST {action}).
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withMember(req, async (ctx) => {
    const t = await getTender(ctx, id);
    if (!t) throw new TcError(404, "NO_TENDER", "Tender not found.");
    return { tender: t, mayWrite: ctx.mayWrite };
  });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { action?: string; companyIds?: unknown } | null;
  if (!body || (body.action !== "invite" && body.action !== "close")) return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  return withMember(
    req,
    async (ctx) => {
      if (body.action === "close") {
        await closeTender(ctx, id);
        return { ok: true };
      }
      return inviteCompanies(ctx, id, body.companyIds);
    },
    { change: true },
  );
}
