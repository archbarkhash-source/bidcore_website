import { NextRequest } from "next/server";
import { withMember } from "@/lib/tc-web-http";
import { putTenderChunk } from "@/lib/tc-web";

export const dynamic = "force-dynamic";

// One piece (at most 4 MB, raw bytes) of a document being uploaded.
export async function PUT(req: NextRequest, { params }: { params: Promise<{ fileId: string; n: string }> }) {
  const { fileId, n } = await params;
  const bytes = new Uint8Array(await req.arrayBuffer());
  return withMember(
    req,
    async (ctx) => {
      await putTenderChunk(ctx, fileId, Number(n), bytes);
      return { ok: true };
    },
    { change: true },
  );
}
