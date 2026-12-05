import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { isAdminEmail } from "@/lib/marketplace/auth";
import { IMPORT_FIELDS, MAX_IMPORT_ROWS, runImport, type ImportRow } from "@/lib/marketplace/import";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Admin only. dryRun=true validates and reports; dryRun=false creates the valid, non-duplicate rows as UNLISTED, unclaimed, unverified records.
export async function POST(req: NextRequest) {
  const user = await getCurrentUser().catch(() => null);
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });

  let body: { rows?: unknown; dryRun?: unknown; sourceNote?: unknown; attested?: unknown; filename?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const sourceNote = typeof body.sourceNote === "string" ? body.sourceNote.trim().slice(0, 300) : "";
  const dryRun = body.dryRun !== false;
  if (!Array.isArray(body.rows) || body.rows.length === 0) return NextResponse.json({ error: "The file has no data rows." }, { status: 400 });
  if (body.rows.length > MAX_IMPORT_ROWS) return NextResponse.json({ error: `Import at most ${MAX_IMPORT_ROWS} rows at a time, so split the file.` }, { status: 400 });
  if (!dryRun) {
    if (sourceNote.length < 5) return NextResponse.json({ error: "Describe the source of this data (required for attribution)." }, { status: 400 });
    if (body.attested !== true) return NextResponse.json({ error: "Confirm you are entitled to use this data." }, { status: 400 });
  }
  // Keep only the known fields, as strings.
  const rows: ImportRow[] = body.rows.map((r) => {
    const out: ImportRow = {};
    for (const f of IMPORT_FIELDS) {
      const v = (r as Record<string, unknown>)?.[f];
      if (typeof v === "string" || typeof v === "number") out[f] = String(v);
    }
    return out;
  });
  try {
    const result = await runImport(rows, { dryRun, sourceNote, filename: typeof body.filename === "string" ? body.filename : undefined, actor: { id: user.id, email: user.email } });
    return NextResponse.json(result);
  } catch (e) {
    console.error("[marketplace] import failed:", (e as Error).message);
    return NextResponse.json({ error: "The import failed. Nothing was lost; try again or contact an engineer." }, { status: 500 });
  }
}
