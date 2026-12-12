import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { OTP_MAX_ATTEMPTS, codesMatch } from "@/lib/otp";
import { payloadFor, pushContractor } from "@/lib/contractor-sync";
import { createEmailProof } from "@/lib/handoff";
import { recordJoin } from "@/lib/invites";
import { recordSignup } from "@/lib/acquisition";
import { ATTRIBUTION_COOKIE, describeClient, parseAttribution, signupPage } from "@/lib/acquisition-core";
import { SESSION_COOKIE, cookieDomainFor, createSessionValue, sessionCookieOptionsFor } from "@/lib/session";

interface Payload {
  name: string;
  email: string;
  phone: string;
  role: string;
  companyName: string;
  city: string | null;
  phoneCodeHash?: string;
  mobile91?: string;
}

// Step 2 of signup: confirm the emailed code, then create the account (or
// sign an existing member back in) and set the session cookie.
export async function POST(req: NextRequest) {
  let body: { email?: unknown; code?: unknown; phoneCode?: unknown; startTenderTrial?: unknown; inviteCode?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";
  if (!email || !/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: "Enter the 6-digit code from your email." }, { status: 400 });
  }

  const otp = await db.signupOtp.findUnique({ where: { email } });
  if (!otp || otp.expiresAt.getTime() < Date.now()) {
    return NextResponse.json(
      { error: "That code has expired. Request a new one." },
      { status: 400 },
    );
  }
  if (otp.attempts >= OTP_MAX_ATTEMPTS) {
    await db.signupOtp.delete({ where: { email } });
    return NextResponse.json(
      { error: "Too many incorrect attempts. Request a new code." },
      { status: 429 },
    );
  }
  const p = otp.payload as unknown as Partial<Payload>;
  // Step 1 sends no SMS code at present. If a request does carry one, both codes must be right (a wrong guess of either counts toward the same attempt limit).
  const phoneCode = typeof body.phoneCode === "string" ? body.phoneCode.trim() : "";
  if (p.phoneCodeHash && p.mobile91 && !/^\d{6}$/.test(phoneCode)) {
    return NextResponse.json({ error: "Enter the 6-digit code sent by SMS to your mobile number.", field: "phoneCode" }, { status: 400 });
  }
  const emailOk = codesMatch(otp.codeHash, email, code);
  const phoneOk = !p.phoneCodeHash || !p.mobile91 || codesMatch(p.phoneCodeHash, `phone:${p.mobile91}`, phoneCode);
  if (!emailOk || !phoneOk) {
    await db.signupOtp.update({ where: { email }, data: { attempts: { increment: 1 } } });
    return NextResponse.json(
      { error: !emailOk ? "Incorrect email code. Please try again." : "Incorrect mobile code. Please try again.", field: !emailOk ? "code" : "phoneCode" },
      { status: 400 },
    );
  }

  // An existing member is simply signed back in; stored details aren't overwritten.
  let user = await db.user.findUnique({ where: { email } });
  const isNew = !user;
  if (!user) {
    if (!p.name || !p.phone || !p.role || !p.companyName) {
      return NextResponse.json(
        { error: "No account found for this email. Please sign up first." },
        { status: 404 },
      );
    }
    user = await db.user.create({
      data: {
        name: p.name,
        email,
        phone: p.phone,
        role: p.role,
        companyName: p.companyName,
        city: p.city ?? null,
      },
    });
  }
  await db.signupOtp.delete({ where: { email } });
  if (isNew) {
    await recordJoin(user.id, body.inviteCode); // came through a member's invitation link: counted for that member
    // how they arrived (the link's ?src= remembered in a cookie), for the admin's acquisition dashboard
    // plus the device (from the browser's description, which is not stored), the place (the host's country / state / city lookup; the IP address is not stored) and the sign-up page
    const place = (h: string) => {
      try {
        return decodeURIComponent(req.headers.get(h) ?? "").replace(/[^\p{L}\p{N} .,'-]/gu, "").slice(0, 60);
      } catch {
        return "";
      }
    };
    await recordSignup(user.id, parseAttribution(req.cookies.get(ATTRIBUTION_COOKIE)?.value), body.startTenderTrial === true ? "tender_connect" : "website", {
      client: describeClient(req.headers.get("user-agent")),
      country: place("x-vercel-ip-country"),
      region: place("x-vercel-ip-country-region"),
      city: place("x-vercel-ip-city"),
      page: signupPage(req.headers.get("referer")),
    });
  }

  // The member is saved here; now copy it to the BidcoreAI India database (and, from there, Contractor_db). A failure is queued for retry, never shown.
  await pushContractor(payloadFor(user));

  // the trial needs a company profile, which a new member has not added yet: it starts from the Start free trial button once the profile is saved
  if (body.startTenderTrial === true && (await db.memberCompany.findUnique({ where: { userId: user.id }, select: { userId: true } }))) {
    await db.user.updateMany({
      where: { id: user.id, tenderTrialStartedAt: null },
      data: { tenderTrialStartedAt: new Date() },
    });
  }

  // proof that this address was verified here - the BidcoreAI sign-up from bidcore.in requires it
  const res = NextResponse.json({ ok: true, user: { name: user.name }, handoff: createEmailProof(user.email) });
  const host = req.headers.get("host");
  res.cookies.set(SESSION_COOKIE, createSessionValue(user.id), sessionCookieOptionsFor(host));
  // an earlier host-only cookie (from before the sign-in was shared with app.bidcore.in) would be sent beside the new one: remove it
  if (cookieDomainFor(host)) res.headers.append("Set-Cookie", `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure`);
  return res;
}
