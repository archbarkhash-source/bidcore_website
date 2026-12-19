// Contact verification for points of contact (POCs): the pure rules (no database, no network), unit-tested. See docs/contact-verification-design.md.
//  * An e-mail or mobile number is shown publicly only while it is verified, one channel at a time: a verified e-mail alone is shown, a verified mobile alone is shown, both when both are.
//  * Admin-created profiles are exempt: their contacts need no code. They are labelled Admin Created and never get Contact Verified by themselves.
//  * Four statuses stay separate: where the profile came from, whether the contact is verified, and (elsewhere) whether Bidcore reviewed the company itself.
//  * Codes: e-mail is 6 digits, the WhatsApp code is BC-XXXXXX. Both last 5 minutes, work once and die after a few wrong tries.
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const CODE_MINUTES = 5;
export const MAX_TRIES = 5;
export const RESEND_GAP_SECONDS = 60;
export const EMAIL_CODES_PER_ADDRESS_PER_HOUR = 3;
export const EMAIL_CODES_PER_ADDRESS_PER_DAY = 5;
export const EMAIL_CODES_PER_USER_PER_DAY = 20;
export const MOBILE_CODES_PER_USER_PER_HOUR = 3;
export const MOBILE_CODES_PER_NUMBER_PER_DAY = 10;
export const MAX_POCS_PER_COMPANY = 10;
export const CONSENT_VERSION = "2026-12-poc-1"; // the wording the owner agreed to; changing the wording means a new version

export const DEPARTMENTS = ["Management", "Business Development", "Tendering", "Estimation", "Procurement", "Contracts", "Engineering", "Project Management", "Finance and Accounts", "Sales", "Human Resources", "Other"] as const;
export type Department = (typeof DEPARTMENTS)[number];
/** A department is never required: blank means none. A value not on the list is refused. */
export function cleanDepartment(v: unknown): { ok: true; value: Department | null } | { ok: false } {
  if (v === undefined || v === null || v === "") return { ok: true, value: null };
  return typeof v === "string" && (DEPARTMENTS as readonly string[]).includes(v) ? { ok: true, value: v as Department } : { ok: false };
}

export type Channel = "email" | "mobile";
export type Origin = "admin" | "user";

// ---- what is typed ----------------------------------------------------------------------------------------------------------------------------------------------------
const control = /[\u0000-\u001f\u007f]/g;
export const cleanText = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(control, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");

export function normalizeEmail(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const e = v.trim().toLowerCase();
  return e.length <= 120 && /^[^\s@<>",;:]+@[^\s@<>",;:]+\.[a-z]{2,}$/.test(e) ? e : null;
}

/** A mobile number as digits with its country code ("919876543210"), or null. Without a plus, 10 digits starting 6 to 9 is an Indian mobile; any other country needs its code with a plus (or 00). */
export function normalizeMobile(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 30) return null;
  const raw = v.trim();
  const intl = raw.startsWith("+") || raw.startsWith("00");
  let d = raw.replace(/\D/g, "");
  if (raw.startsWith("00")) d = d.slice(2);
  if (intl) {
    if (!/^[1-9]\d{7,14}$/.test(d)) return null;
    return d.startsWith("91") && !/^91[6-9]\d{9}$/.test(d) ? null : d;
  }
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (/^[6-9]\d{9}$/.test(d)) return `91${d}`;
  return /^91[6-9]\d{9}$/.test(d) ? d : null;
}
export const displayMobile = (digits: string): string => (digits.startsWith("91") && digits.length === 12 ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}` : `+${digits}`);

export interface PocInput {
  fullName: string;
  designation: string;
  department: Department | null;
  email: string;
  mobile: string; // digits with country code
  isPrimary: boolean;
}
export type PocParse = { ok: true; value: PocInput } | { ok: false; field: string; message: string };

/** Full name, designation, e-mail and mobile are required; department is not. Any e-mail provider is accepted (Gmail, Outlook, Yahoo or a company address). */
export function parsePocInput(b: Record<string, unknown>): PocParse {
  const fullName = cleanText(b.fullName, 120);
  if (fullName.length < 2) return { ok: false, field: "fullName", message: "Enter the person's full name." };
  const designation = cleanText(b.designation, 100);
  if (designation.length < 2) return { ok: false, field: "designation", message: "Enter the person's designation, for example Estimation Manager." };
  const email = normalizeEmail(b.email);
  if (!email) return { ok: false, field: "email", message: "Enter a valid e-mail address." };
  const mobile = normalizeMobile(b.mobile);
  if (!mobile) return { ok: false, field: "mobile", message: "Enter a valid mobile number with 10 digits, or with the country code, for example +971 50 123 4567." };
  const dep = cleanDepartment(b.department);
  if (!dep.ok) return { ok: false, field: "department", message: "Choose a department from the list, or leave it blank." };
  return { ok: true, value: { fullName, designation, department: dep.value, email, mobile, isPrimary: b.isPrimary === true } };
}

// ---- codes ---------------------------------------------------------------------------------------------------------------------------------------------------------
export const makeEmailCode = (): string => String(randomInt(0, 1_000_000)).padStart(6, "0");
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L: the code is read from a screen and typed or sent from a phone
export const makeMobileCode = (): string => `BC-${Array.from({ length: 6 }, () => ALPHABET[randomInt(0, ALPHABET.length)]).join("")}`;

export const cleanEmailCode = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const d = v.replace(/[\s-]/g, "");
  return /^\d{6}$/.test(d) ? d : null;
};
/** The code in a WhatsApp message: BC- and six characters, in any letter case, anywhere in the text. */
export function codeInMessage(text: unknown): string | null {
  if (typeof text !== "string" || text.length > 1000) return null;
  const m = text.toUpperCase().match(/\bBC[-\s]?([A-HJKMNP-Z2-9]{6})\b/);
  return m ? `BC-${m[1]}` : null;
}

/** Keyed hash of a code. E-mail codes are tied to the POC and the address they were sent to, so a code cannot be used for another contact. */
export const hashCode = (secret: string, channel: Channel, code: string, bind = ""): string => createHmac("sha256", `contact-code|${secret}`).update(`${channel}|${bind}|${code}`).digest("hex");
export function hashesEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// ---- WhatsApp webhook (Meta signs every call with the app secret) ------------------------------------------------------------------------------------------------------
export function verifyMetaSignature(rawBody: string, header: string | null | undefined, appSecret: string | undefined): boolean {
  if (!appSecret || !header || !header.startsWith("sha256=")) return false;
  const want = createHmac("sha256", appSecret).update(rawBody).digest("hex");
  return hashesEqual(header.slice(7).toLowerCase(), want);
}

export interface InboundMessage {
  id: string;
  from: string; // digits with country code
  text: string;
}
/** The text messages in a WhatsApp Cloud API webhook body. Everything else (status updates, images, reactions) is ignored. */
export function inboundMessages(body: unknown): InboundMessage[] {
  const out: InboundMessage[] = [];
  const entries = (body as { entry?: unknown[] } | null)?.entry;
  if (!Array.isArray(entries)) return out;
  for (const e of entries) {
    const changes = (e as { changes?: unknown[] })?.changes;
    if (!Array.isArray(changes)) continue;
    for (const c of changes) {
      const msgs = (c as { value?: { messages?: unknown[] } })?.value?.messages;
      if (!Array.isArray(msgs)) continue;
      for (const m of msgs as { id?: unknown; from?: unknown; type?: unknown; text?: { body?: unknown } }[]) {
        if (m?.type === "text" && typeof m.id === "string" && typeof m.from === "string" && /^\d{8,15}$/.test(m.from) && typeof m.text?.body === "string") out.push({ id: m.id.slice(0, 200), from: m.from, text: m.text.body });
      }
    }
  }
  return out;
}

export const whatsappLink = (businessNumber: string, code: string): string => `https://wa.me/${businessNumber.replace(/\D/g, "")}?text=${encodeURIComponent(`Verify my mobile number on Bidcore: ${code}`)}`;

// ---- status and what may be shown ----------------------------------------------------------------------------------------------------------------------------------
export interface PocState {
  origin: Origin;
  isPrimary: boolean;
  emailVerifiedAt: Date | string | null;
  mobileVerifiedAt: Date | string | null;
  consentAt: Date | string | null;
  visible: boolean; // the owner (or admin) has not hidden it
}
export type ContactStatus = "admin_created" | "verification_pending" | "contact_verified";

/** Contact Verified needs both channels verified on their own. An admin-entered contact is only ever Admin Created. */
export function contactStatus(p: Pick<PocState, "origin" | "emailVerifiedAt" | "mobileVerifiedAt">): ContactStatus {
  if (p.origin === "admin") return "admin_created";
  return p.emailVerifiedAt && p.mobileVerifiedAt ? "contact_verified" : "verification_pending";
}
export const STATUS_LABEL: Record<ContactStatus, string> = { admin_created: "Admin Created", verification_pending: "Verification Pending", contact_verified: "Contact Verified" };

/** What of a POC the public may see. A user's contact is public one verified channel at a time, and an additional POC also needs the owner's consent. Admin contacts follow `visible`. */
export function publicPart(p: PocState): { name: boolean; email: boolean; mobile: boolean } {
  const none = { name: false, email: false, mobile: false };
  if (!p.visible) return none;
  if (p.origin === "admin") return { name: true, email: true, mobile: true };
  if (!p.isPrimary && !p.consentAt) return none;
  const email = Boolean(p.emailVerifiedAt);
  const mobile = Boolean(p.mobileVerifiedAt);
  return { name: email || mobile, email, mobile };
}

/** A new user-created company can be published only when its primary contact has both channels verified. */
export const mayPublish = (p: Pick<PocState, "emailVerifiedAt" | "mobileVerifiedAt"> | null): boolean => Boolean(p && p.emailVerifiedAt && p.mobileVerifiedAt);

/** What a change to a contact does: a changed e-mail or mobile loses its verification (and the consent), anything else keeps them. */
export function changeEffect(before: { email: string; mobile: string }, after: { email: string; mobile: string }): { emailChanged: boolean; mobileChanged: boolean } {
  return { emailChanged: before.email !== after.email, mobileChanged: before.mobile !== after.mobile };
}
