// The acquisition dashboard's numbers. Admin only; everyone else gets "not found".
//   GET ?period=1|7|30|0  -> KPIs, channels, the last 14 days and the newest sign-ups (days are Indian days; 0 = all time)
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { acquisitionReport, type Period } from "@/lib/acquisition";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest) {
  if (!isAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)) return json(404, { error: "Not found" });
  const p = Number(new URL(req.url).searchParams.get("period"));
  const period: Period = p === 1 || p === 7 || p === 30 || p === 0 ? p : 7;
  try {
    return json(200, await acquisitionReport(period));
  } catch {
    return json(503, { error: "The numbers are not available right now." });
  }
}
