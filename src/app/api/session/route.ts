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
  if (!userId) return NextResponse.json({ user: null, admin, tcUser: false });

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { name: true, companyName: true, tenderTrialStartedAt: true },
  });
  // an existing Tender Connect user: a free trial started, or linked to a Tender Connect company account (the "Invite on Tender Connect" button is offered only to them)
  let tcUser = Boolean(user?.tenderTrialStartedAt);
  if (user && !tcUser) {
    try {
      tcUser = (await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM tc_account_users WHERE user_id = $1 LIMIT 1`, userId)).length > 0;
    } catch {
      /* the Tender Connect tables do not exist yet: nobody is linked */
    }
  }
  return NextResponse.json({ user, admin, tcUser });
}
