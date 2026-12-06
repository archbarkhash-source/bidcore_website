import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const jar = await cookies();
  // `admin` is true only for a valid, unexpired admin sign-in on a host where the admin is set up (it tells the header to show "Admin" and a Sign Out button).
  const admin = isAdminCookie(jar.get(ADMIN_COOKIE_NAME)?.value);
  const userId = readSessionUserId(jar.get(SESSION_COOKIE)?.value);
  if (!userId) return NextResponse.json({ user: null, admin });

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { name: true, companyName: true, tenderTrialStartedAt: true },
  });
  return NextResponse.json({ user, admin });
}
