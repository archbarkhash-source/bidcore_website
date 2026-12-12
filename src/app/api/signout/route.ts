import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookieHeaders } from "@/lib/session";

export async function POST(req: NextRequest) {
  const res = NextResponse.json({ ok: true });
  for (const line of clearSessionCookieHeaders(req.headers.get("host"))) res.headers.append("Set-Cookie", line);
  return res;
}
