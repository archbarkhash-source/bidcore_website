import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { WEB_APP_OPEN } from "@/lib/app-host";
import { db } from "@/lib/db";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";

// Starts the free period for Tender Invite on the signed-in member, who must have added a company profile.
// Calling it again never restarts an existing one.
export async function POST() {
  if (!WEB_APP_OPEN) return NextResponse.json({ error: "Tender Connect on the web is coming soon.", code: "COMING_SOON" }, { status: 503 });
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });

  // A company profile is required first: the trial is for a company that is listed on Bidcore.
  const company = await db.memberCompany.findUnique({ where: { userId }, select: { userId: true } });
  if (!company) return NextResponse.json({ error: "Add your company profile first, then start your free trial.", code: "COMPANY_PROFILE_REQUIRED" }, { status: 400 });

  await db.user.updateMany({
    where: { id: userId, tenderTrialStartedAt: null },
    data: { tenderTrialStartedAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}
