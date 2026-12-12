// A signed-in member's own profile completion and what to improve. Only the member's own company is ever read.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { tipsForMember } from "@/lib/admin-completion";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  const none = NextResponse.json({ percent: null, tips: [] }, { headers: { "Cache-Control": "no-store" } });
  if (!userId) return none;
  try {
    const r = await tipsForMember(userId);
    return r ? NextResponse.json(r, { headers: { "Cache-Control": "no-store" } }) : none;
  } catch {
    return none;
  }
}
