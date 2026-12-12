import { NextRequest } from "next/server";
import { withMember } from "@/lib/tc-web-http";
import { beginTenderFile } from "@/lib/tc-web";

export const dynamic = "force-dynamic";

// Start uploading a document of the tender: {name, mime, size, sha256} -> {fileId, chunks, chunkBytes, existing}. The pieces then go to /api/workspace/files/<id>/chunks/<n>.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  return withMember(req, (ctx) => beginTenderFile(ctx, id, body), { change: true });
}
