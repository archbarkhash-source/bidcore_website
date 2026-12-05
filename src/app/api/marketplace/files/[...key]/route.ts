import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import { openFile, uploadsConfigured } from "@/lib/marketplace/storage";

export const dynamic = "force-dynamic";

// Streams a stored logo / brochure from the private bucket. Only keys written by the upload route match the pattern; anything else is a 404.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params;
  if (!uploadsConfigured()) return new NextResponse(null, { status: 404 });
  try {
    const f = await openFile(key.join("/"));
    if (!f) return new NextResponse(null, { status: 404 });
    return new NextResponse(Readable.toWeb(f.stream) as ReadableStream, {
      headers: {
        "Content-Type": f.contentType,
        ...(f.size ? { "Content-Length": String(f.size) } : {}),
        "Cache-Control": "public, max-age=31536000, immutable", // the name contains a random id, so a changed file always has a new URL
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
        "Content-Disposition": f.contentType === "application/pdf" ? 'inline; filename="brochure.pdf"' : "inline",
      },
    });
  } catch (e) {
    console.error("[marketplace] file read failed:", (e as Error).message);
    return new NextResponse(null, { status: 404 });
  }
}
