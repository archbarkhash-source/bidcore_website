// The acquisition dashboard's numbers. Admin only; everyone else gets "not found".
//   GET ?period=today|week|7d|month|30d|year|365d|all  -> KPIs, channels, the last 14 days, the newest sign-ups and every detail of where they came from (days are Indian days; 0 = all time)
//   GET ?view=members&period=&channel=&q=  -> the members who joined, each with their whole journey
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { acquisitionDetails, acquisitionMembers, acquisitionReport, acquisitionUsage } from "@/lib/acquisition";
import { parsePeriod } from "@/lib/acquisition-core";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest) {
  if (!isAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)) return json(404, { error: "Not found" });
  const sp = new URL(req.url).searchParams;
  const period = parsePeriod(sp.get("period"));
  try {
    if (sp.get("view") === "members") return json(200, await acquisitionMembers(period, sp.get("channel") ?? "", sp.get("q") ?? ""));
    const [report, details, usage] = await Promise.all([acquisitionReport(period), acquisitionDetails(period), acquisitionUsage(period)]);
    return json(200, { ...report, details, usage });
  } catch {
    return json(503, { error: "The numbers are not available right now." });
  }
}
