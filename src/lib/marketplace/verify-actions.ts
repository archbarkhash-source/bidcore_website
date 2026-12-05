"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { generateCode, hashCode, codesMatch, OTP_MAX_ATTEMPTS, OTP_RESEND_MS, OTP_TTL_MS } from "@/lib/otp";
import { allowSms, isValidIndianMobile, sendPhoneCode, smsConfigured } from "@/lib/sms";
import { audit } from "./audit";
import { manageableCompany, requireUser } from "./auth";
import { MP } from "./constants";
import { toIndianMobile } from "./identity";

// Phone verification for a company's public number: an SMS one-time code, sent through the same MSG91 setup as the sign-up codes (src/lib/sms.ts).
// Only the manager of the company can ask for a code, and only for the number currently saved on the profile. Verification is never set any other way.

const str = (v: FormDataEntryValue | null | undefined, max = 100) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const back = (companyId: string, params: Record<string, string>) => `${MP}/dashboard/profile?company=${companyId}&${new URLSearchParams(params)}#contact-verification`;

export async function sendCompanyPhoneCode(formData: FormData) {
  const user = await requireUser(`${MP}/dashboard/profile`);
  const companyId = str(formData.get("companyId"), 40);
  const company = await manageableCompany(user.id, user.email, companyId);
  if (!company) redirect(`${MP}/dashboard`);
  const mobile91 = toIndianMobile(company.phone);
  if (!mobile91 || !isValidIndianMobile(mobile91)) redirect(back(company.id, { vError: "Save a valid Indian mobile number (10 digits) on the profile first. Landlines and non-Indian numbers cannot be verified by SMS yet." }));
  if (company.phoneVerifiedAt && company.phoneVerifiedNumber === mobile91) redirect(back(company.id, { vDone: "1" }));
  if (!smsConfigured() && process.env.NODE_ENV === "production") redirect(back(company.id, { vError: "SMS verification is not available right now. Please try again later." }));

  const now = new Date();
  const existing = await db.phoneVerification.findUnique({ where: { companyId: company.id } });
  if (existing && now.getTime() - existing.lastSentAt.getTime() < OTP_RESEND_MS) redirect(back(company.id, { vError: "Please wait a few seconds before asking for another code.", vSent: "1" }));
  const sameWindow = existing && now.getTime() - existing.windowFrom.getTime() < 3600_000;
  if (existing && sameWindow && existing.sentCount >= 3) redirect(back(company.id, { vError: "Too many codes requested. Try again in an hour." }));
  if (!allowSms(`company-phone:${mobile91}`, 3)) redirect(back(company.id, { vError: "Too many codes requested for this number. Try again in an hour." }));

  const code = generateCode();
  const data = { phone: mobile91, codeHash: hashCode(`phone:${mobile91}`, code), expiresAt: new Date(now.getTime() + OTP_TTL_MS), attempts: 0, lastSentAt: now };
  await db.phoneVerification.upsert({
    where: { companyId: company.id },
    create: { companyId: company.id, ...data },
    update: { ...data, ...(sameWindow ? { sentCount: { increment: 1 } } : { sentCount: 1, windowFrom: now }) },
  });
  try {
    await sendPhoneCode(mobile91, code);
  } catch (e) {
    console.error("[marketplace] SMS failed:", (e as Error).message);
    redirect(back(company.id, { vError: "We could not send the SMS. Check the number and try again." }));
  }
  redirect(back(company.id, { vSent: "1" }));
}

export async function verifyCompanyPhoneCode(formData: FormData) {
  const user = await requireUser(`${MP}/dashboard/profile`);
  const companyId = str(formData.get("companyId"), 40);
  const company = await manageableCompany(user.id, user.email, companyId);
  if (!company) redirect(`${MP}/dashboard`);
  const code = str(formData.get("code"), 10).replace(/\s/g, "");
  const row = await db.phoneVerification.findUnique({ where: { companyId: company.id } });
  const mobile91 = toIndianMobile(company.phone);
  const fail = (msg: string): never => redirect(back(company.id, { vError: msg, vSent: "1" }));
  if (!row || !mobile91 || row.phone !== mobile91) fail("Request a new code for the number saved on the profile.");
  if (row!.expiresAt.getTime() < Date.now()) fail("That code has expired. Request a new one.");
  if (row!.attempts >= OTP_MAX_ATTEMPTS) fail("Too many wrong attempts. Request a new code.");
  if (!/^\d{6}$/.test(code) || !codesMatch(row!.codeHash, `phone:${mobile91}`, code)) {
    await db.phoneVerification.update({ where: { companyId: company.id }, data: { attempts: { increment: 1 } } });
    fail("That code is not right.");
  }
  await db.$transaction([
    db.company.update({ where: { id: company.id }, data: { phoneVerifiedAt: new Date(), phoneVerifiedNumber: mobile91 } }),
    db.phoneVerification.delete({ where: { companyId: company.id } }),
  ]);
  await audit("company", company.id, "contact.phone_verified", user);
  redirect(back(company.id, { vDone: "1" }));
}
