import { NextRequest } from "next/server";
import { withMember } from "@/lib/tc-web-http";
import { completeTenderFile } from "@/lib/tc-web";

export const dynamic = "force-dynamic";

// Checks the size and SHA-256 of the uploaded pieces and makes the document available.
export async function POST(req: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  return withMember(
    req,
    async (ctx) => {
      await completeTenderFile(ctx, fileId);
      return { ok: true };
    },
    { change: true },
  );
}
