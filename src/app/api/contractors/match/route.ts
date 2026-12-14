import { NextRequest, NextResponse } from "next/server";
import { matchDirectory } from "@/lib/contractor-match";
import { parseMatchRequest } from "@/lib/contractor-match-request";
import { allow } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// Contractor Match Intelligence: the same fields as the match page (work, work_mode, state, city, value, exp, cert ... and a *_level of mandatory / preferred / optional / off for each).
// Public companies only, no contact detail. Returns Best / Second best / Third best among the fully eligible companies, the potentially eligible ones with their gaps, and the not eligible with the reason.
export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allow(`match:${ip}`, 60, 60 * 60 * 1000)) return NextResponse.json({ error: "Too many searches. Try again later." }, { status: 429 });
  const raw: Record<string, string[]> = {};
  for (const [k, v] of new URL(req.url).searchParams) (raw[k] ??= []).push(v);
  const request = parseMatchRequest(raw);
  if (!Object.keys(request).length) return NextResponse.json({ error: "Give at least one requirement, for example work=Electrical." }, { status: 400 });
  const res = await matchDirectory(request);
  return res.ok ? NextResponse.json({ request, ...res.data }) : NextResponse.json({ error: "The directory is temporarily unavailable." }, { status: 503 });
}
