// Contact verification for points of contact (POCs): storage and the actions behind /api/pocs, /api/whatsapp/webhook and /api/admin/pocs. The rules are in contact-verify-core.
// Off by default: CONTACT_VERIFICATION=on switches it on, and VERIFY_WHATSAPP_ENABLED=on (with WHATSAPP_APP_SECRET and WHATSAPP_BUSINESS_NUMBER) switches the WhatsApp check on. This file never
// sends a WhatsApp message: the mobile is verified only by a message the user sends to Bidcore.
import "server-only";
import { db } from "@/lib/db";
import { ensureSchema } from "@/lib/schema-version";
import { sendMail } from "@/lib/mail";
import { AdminError } from "@/lib/admin-tenders";
import {
  CODE_MINUTES, CONSENT_VERSION, EMAIL_CODES_PER_ADDRESS_PER_DAY, EMAIL_CODES_PER_ADDRESS_PER_HOUR, EMAIL_CODES_PER_USER_PER_DAY, MAX_POCS_PER_COMPANY, MAX_TRIES, MOBILE_CODES_PER_NUMBER_PER_DAY,
  MOBILE_CODES_PER_USER_PER_HOUR, RESEND_GAP_SECONDS, cleanDepartment, cleanEmailCode, cleanText, codeInMessage, contactStatus, displayMobile, hashCode, hashesEqual, makeEmailCode, makeMobileCode,
  mayPublish, normalizeEmail, normalizeMobile, parsePocInput, publicPart, whatsappLink, type Channel, type ContactStatus, type InboundMessage, type Origin, type PocInput, type PocState,
} from "@/lib/contact-verify-core";

// ---- switches -----------------------------------------------------------------------------------------------------------------------------------------------------
export const verificationOn = (): boolean => process.env.CONTACT_VERIFICATION === "on";
export const whatsappOn = (): boolean => verificationOn() && process.env.VERIFY_WHATSAPP_ENABLED === "on" && !!process.env.WHATSAPP_APP_SECRET && !!process.env.WHATSAPP_BUSINESS_NUMBER;
export const emailDailyCap = (): number => Math.max(1, Number(process.env.VERIFY_EMAIL_DAILY_CAP) || 100);
const secret = (): string => process.env.SESSION_SECRET || "bidcore";

export class VerifyError extends Error {
  constructor(public status: number, message: string, public code = "VERIFY") {
    super(message);
  }
}

// ---- tables --------------------------------------------------------------------------------------------------------------------------------------------------------
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS company_pocs (
     id                 BIGSERIAL PRIMARY KEY,
     company_key        TEXT NOT NULL,
     owner_user_id      TEXT,
     full_name          TEXT NOT NULL,
     designation        TEXT NOT NULL DEFAULT '',
     department         TEXT,
     email              TEXT NOT NULL DEFAULT '',
     mobile             TEXT NOT NULL DEFAULT '',
     is_primary         BOOLEAN NOT NULL DEFAULT FALSE,
     origin             TEXT NOT NULL DEFAULT 'user',
     created_by         TEXT NOT NULL,
     email_verified_at  TIMESTAMPTZ,
     email_method       TEXT,
     mobile_verified_at TIMESTAMPTZ,
     mobile_method      TEXT,
     consent_at         TIMESTAMPTZ,
     consent_version    TEXT,
     visible            BOOLEAN NOT NULL DEFAULT TRUE,
     created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS company_pocs_company ON company_pocs (company_key)`,
  `CREATE INDEX IF NOT EXISTS company_pocs_owner ON company_pocs (owner_user_id)`,
  `CREATE TABLE IF NOT EXISTS contact_codes (
     id          BIGSERIAL PRIMARY KEY,
     poc_id      BIGINT NOT NULL,
     user_id     TEXT,
     channel     TEXT NOT NULL,
     value       TEXT NOT NULL,
     code_hash   TEXT NOT NULL,
     expires_at  TIMESTAMPTZ NOT NULL,
     tries       INTEGER NOT NULL DEFAULT 0,
     consumed_at TIMESTAMPTZ,
     created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS contact_codes_poc ON contact_codes (poc_id, channel)`,
  // two open WhatsApp codes can never be the same, so a message always finds one request
  `CREATE UNIQUE INDEX IF NOT EXISTS contact_codes_open_mobile ON contact_codes (code_hash) WHERE consumed_at IS NULL AND channel = 'mobile'`,
  `CREATE TABLE IF NOT EXISTS contact_audit (
     id          BIGSERIAL PRIMARY KEY,
     at          TIMESTAMPTZ NOT NULL DEFAULT now(),
     poc_id      BIGINT,
     company_key TEXT,
     actor       TEXT NOT NULL,
     action      TEXT NOT NULL,
     detail      JSONB
   )`,
  `CREATE INDEX IF NOT EXISTS contact_audit_poc ON contact_audit (poc_id)`,
  `CREATE TABLE IF NOT EXISTS contact_manual_requests (
     id         BIGSERIAL PRIMARY KEY,
     poc_id     BIGINT NOT NULL,
     value      TEXT NOT NULL,
     status     TEXT NOT NULL DEFAULT 'pending',
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     handled_by TEXT,
     handled_at TIMESTAMPTZ,
     note       TEXT
   )`,
  `CREATE INDEX IF NOT EXISTS contact_manual_status ON contact_manual_requests (status)`,
  `CREATE TABLE IF NOT EXISTS contact_inbound (message_id TEXT PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS contact_usage (day DATE NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, kind))`,
];
export const ensureContactTables = () => ensureSchema("contact_verify", SCHEMA);

async function bump(kind: string) {
  await db.$executeRawUnsafe(`INSERT INTO contact_usage (day, kind, n) VALUES (CURRENT_DATE, $1, 1) ON CONFLICT (day, kind) DO UPDATE SET n = contact_usage.n + 1`, kind);
}
async function audit(actor: string, action: string, poc: { id: number | bigint; company_key: string } | null, detail: Record<string, unknown> = {}) {
  await db.$executeRawUnsafe(`INSERT INTO contact_audit (poc_id, company_key, actor, action, detail) VALUES ($1, $2, $3, $4, $5::jsonb)`, poc ? Number(poc.id) : null, poc?.company_key ?? null, actor, action, JSON.stringify(detail));
}

// ---- rows ----------------------------------------------------------------------------------------------------------------------------------------------------------
interface PocRow {
  id: bigint | number;
  company_key: string;
  owner_user_id: string | null;
  full_name: string;
  designation: string;
  department: string | null;
  email: string;
  mobile: string;
  is_primary: boolean;
  origin: Origin;
  created_by: string;
  email_verified_at: Date | null;
  email_method: string | null;
  mobile_verified_at: Date | null;
  mobile_method: string | null;
  consent_at: Date | null;
  consent_version: string | null;
  visible: boolean;
  created_at: Date;
  updated_at: Date;
}
const COLS = `id, company_key, owner_user_id, full_name, designation, department, email, mobile, is_primary, origin, created_by, email_verified_at, email_method, mobile_verified_at, mobile_method, consent_at, consent_version, visible, created_at, updated_at`;

export interface Poc {
  id: number;
  companyKey: string;
  fullName: string;
  designation: string;
  department: string | null;
  email: string;
  mobile: string; // digits with country code, "" when none
  mobileShown: string;
  isPrimary: boolean;
  origin: Origin;
  createdBy: string;
  emailVerifiedAt: string | null;
  emailMethod: string | null;
  mobileVerifiedAt: string | null;
  mobileMethod: string | null;
  consent: boolean;
  visible: boolean;
  status: ContactStatus;
  /** What the public sees of this contact right now. */
  publicNow: { name: boolean; email: boolean; mobile: boolean };
  updatedAt: string;
}
const iso = (d: Date | null) => (d ? d.toISOString() : null);
function shape(r: PocRow): Poc {
  const state: PocState = { origin: r.origin, isPrimary: r.is_primary, emailVerifiedAt: r.email_verified_at, mobileVerifiedAt: r.mobile_verified_at, consentAt: r.consent_at, visible: r.visible };
  return {
    id: Number(r.id),
    companyKey: r.company_key,
    fullName: r.full_name,
    designation: r.designation,
    department: r.department,
    email: r.email,
    mobile: r.mobile,
    mobileShown: r.mobile ? displayMobile(r.mobile) : "",
    isPrimary: r.is_primary,
    origin: r.origin,
    createdBy: r.created_by,
    emailVerifiedAt: iso(r.email_verified_at),
    emailMethod: r.email_method,
    mobileVerifiedAt: iso(r.mobile_verified_at),
    mobileMethod: r.mobile_method,
    consent: Boolean(r.consent_at),
    visible: r.visible,
    status: contactStatus({ origin: r.origin, emailVerifiedAt: r.email_verified_at, mobileVerifiedAt: r.mobile_verified_at }),
    publicNow: publicPart(state),
    updatedAt: r.updated_at.toISOString(),
  };
}
const ownKey = (userId: string) => `member:${userId}`;

async function rowOf(id: number): Promise<PocRow | null> {
  if (!Number.isInteger(id) || id < 1) return null;
  return (await db.$queryRawUnsafe<PocRow[]>(`SELECT ${COLS} FROM company_pocs WHERE id = $1`, id))[0] ?? null;
}
/** A member's own POC, or an error: another member's POC is never reachable by id. */
async function ownRow(userId: string, id: number): Promise<PocRow> {
  await ensureContactTables();
  const r = await rowOf(id);
  if (!r || r.owner_user_id !== userId || r.company_key !== ownKey(userId) || r.origin !== "user") throw new VerifyError(404, "That contact was not found.", "NOT_FOUND");
  return r;
}

// ---- reading -------------------------------------------------------------------------------------------------------------------------------------------------------
export async function listOwn(userId: string): Promise<Poc[]> {
  await ensureContactTables();
  return (await db.$queryRawUnsafe<PocRow[]>(`SELECT ${COLS} FROM company_pocs WHERE company_key = $1 ORDER BY is_primary DESC, id`, ownKey(userId))).map(shape);
}
export async function primaryOf(userId: string): Promise<Poc | null> {
  return (await listOwn(userId)).find((p) => p.isPrimary) ?? null;
}

/** A new user-created company is one with a primary POC of its own, or none saved yet. A company saved before verification existed (a saved company and no POC) is left as it is. */
export async function needsPrimaryVerification(userId: string): Promise<boolean> {
  if (!verificationOn()) return false;
  if (await primaryOf(userId)) return true;
  return !(await db.memberCompany.findUnique({ where: { userId }, select: { id: true } }));
}

/** Whether the company may be published: not required for an older company, and for a new one both channels of the primary contact must be verified. */
export async function mayPublishCompany(userId: string): Promise<boolean> {
  if (!(await needsPrimaryVerification(userId))) return true;
  const p = await primaryOf(userId);
  return mayPublish(p ? { emailVerifiedAt: p.emailVerifiedAt, mobileVerifiedAt: p.mobileVerifiedAt } : null);
}

/** For a claim of an existing company: the claimant has a contact of their own with both channels verified. */
export async function hasVerifiedContact(userId: string): Promise<boolean> {
  await ensureContactTables();
  return (await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM company_pocs WHERE owner_user_id = $1 AND origin = 'user' AND email_verified_at IS NOT NULL AND mobile_verified_at IS NOT NULL LIMIT 1`, userId)).length > 0;
}

/** The sender's phone for an enquiry: only a mobile the sender verified. With this feature off, the number on the account is passed through as it always was. */
export async function senderPhoneForEnquiry(userId: string, accountPhone: string | null): Promise<string | null> {
  if (!verificationOn()) return accountPhone;
  try {
    await ensureContactTables();
    const r = (await db.$queryRawUnsafe<{ mobile: string }[]>(`SELECT mobile FROM company_pocs WHERE owner_user_id = $1 AND origin = 'user' AND mobile_verified_at IS NOT NULL AND mobile <> '' ORDER BY is_primary DESC, id LIMIT 1`, userId))[0];
    return r ? displayMobile(r.mobile) : null;
  } catch {
    return null;
  }
}

/**
 * The contact of the member's company as the directory may hold it. Without a POC of their own (an older company) the account's phone and e-mail are used as before. With a primary POC,
 * only what is verified is used, one channel at a time: a verified e-mail alone gives the e-mail, both give both. The name follows when at least one is verified.
 */
export async function ownContactFor(user: { id: string; phone: string | null; email: string | null }, person: { contactName: string | null; designation: string | null } | null) {
  const base = { phone: user.phone, email: user.email, contactName: person?.contactName ?? null, designation: person?.designation ?? null };
  if (!verificationOn()) return base;
  try {
    const p = await primaryOf(user.id);
    if (!p) return base;
    const part = p.publicNow;
    return { phone: part.mobile ? p.mobileShown : null, email: part.email ? p.email : null, contactName: part.name ? p.fullName : null, designation: part.name ? p.designation : null };
  } catch {
    return { phone: null, email: null, contactName: null, designation: null }; // when in doubt, nothing unverified is published
  }
}

// ---- owner: add, change, delete -------------------------------------------------------------------------------------------------------------------------------------------
/** A verification that already exists for exactly this contact and the same owner is reused: the same e-mail as the account's (verified at sign-up), or one the owner verified on another of their contacts. */
async function reusable(userId: string, channel: Channel, value: string, account: { email: string; createdAt: Date }): Promise<{ at: Date; method: string } | null> {
  if (!value) return null;
  if (channel === "email" && value === account.email.toLowerCase()) return { at: account.createdAt, method: "signup_otp" };
  const col = channel === "email" ? "email" : "mobile";
  const r = (await db.$queryRawUnsafe<{ at: Date }[]>(`SELECT ${col}_verified_at AS at FROM company_pocs WHERE owner_user_id = $1 AND origin = 'user' AND ${col} = $2 AND ${col}_verified_at IS NOT NULL ORDER BY ${col}_verified_at DESC LIMIT 1`, userId, value))[0];
  return r ? { at: r.at, method: "reused" } : null;
}

async function accountOf(userId: string) {
  const u = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, phone: true, createdAt: true, name: true } });
  if (!u) throw new VerifyError(401, "Please sign in first.", "AUTH");
  return u;
}

export async function addPoc(userId: string, body: Record<string, unknown>): Promise<Poc> {
  const user = await accountOf(userId);
  const parsed = parsePocInput(body);
  if (!parsed.ok) throw new VerifyError(400, parsed.message, parsed.field);
  await ensureContactTables();
  const existing = await listOwn(userId);
  if (existing.length >= MAX_POCS_PER_COMPANY) throw new VerifyError(409, `A company can have up to ${MAX_POCS_PER_COMPANY} contacts.`, "LIMIT");
  const v = parsed.value;
  // The first contact of a company that is not saved yet is its primary contact. A company saved before verification existed keeps its own contact (the account's e-mail and mobile)
  // as it is, so what a member adds there is an additional contact.
  const hasCompany = Boolean(await db.memberCompany.findUnique({ where: { userId }, select: { id: true } }));
  const isPrimary = existing.length === 0 && !hasCompany;
  const em = await reusable(userId, "email", v.email, user);
  const mo = await reusable(userId, "mobile", v.mobile, user);
  const r = (
    await db.$queryRawUnsafe<PocRow[]>(
      `INSERT INTO company_pocs (company_key, owner_user_id, full_name, designation, department, email, mobile, is_primary, origin, created_by, email_verified_at, email_method, mobile_verified_at, mobile_method)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'user', $2, $9, $10, $11, $12) RETURNING ${COLS}`,
      ownKey(userId), userId, v.fullName, v.designation, v.department, v.email, v.mobile, isPrimary, em?.at ?? null, em?.method ?? null, mo?.at ?? null, mo?.method ?? null,
    )
  )[0];
  await audit(userId, "poc_added", r, { primary: isPrimary, emailReused: Boolean(em), mobileReused: Boolean(mo) });
  return shape(r);
}

/** Creates the primary contact of a new company from the account (its e-mail was verified at sign-up) and the name and designation given on the company form. Updates them if it exists. */
export async function ensurePrimary(userId: string, fullName: string, designation: string): Promise<Poc> {
  const user = await accountOf(userId);
  await ensureContactTables();
  const have = (await listOwn(userId)).find((p) => p.isPrimary);
  if (have) {
    const r = (await db.$queryRawUnsafe<PocRow[]>(`UPDATE company_pocs SET full_name = $2, designation = $3, updated_at = now() WHERE id = $1 RETURNING ${COLS}`, have.id, fullName, designation))[0];
    return shape(r);
  }
  const mobile = normalizeMobile(user.phone) ?? "";
  const email = normalizeEmail(user.email) ?? "";
  const mo = await reusable(userId, "mobile", mobile, user);
  const r = (
    await db.$queryRawUnsafe<PocRow[]>(
      `INSERT INTO company_pocs (company_key, owner_user_id, full_name, designation, email, mobile, is_primary, origin, created_by, email_verified_at, email_method, mobile_verified_at, mobile_method)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, 'user', $2, $7, 'signup_otp', $8, $9) RETURNING ${COLS}`,
      ownKey(userId), userId, fullName, designation, email, mobile, email ? user.createdAt : null, mo?.at ?? null, mo?.method ?? null,
    )
  )[0];
  await audit(userId, "poc_added", r, { primary: true, source: "company_form" });
  return shape(r);
}

export async function updatePoc(userId: string, id: number, body: Record<string, unknown>): Promise<Poc> {
  const user = await accountOf(userId);
  const row = await ownRow(userId, id);
  const parsed = parsePocInput({ ...body, isPrimary: row.is_primary });
  if (!parsed.ok) throw new VerifyError(400, parsed.message, parsed.field);
  const v: PocInput = parsed.value;
  const emailChanged = v.email !== row.email;
  const mobileChanged = v.mobile !== row.mobile;
  let em: { at: Date; method: string | null } | null = row.email_verified_at ? { at: row.email_verified_at, method: row.email_method } : null;
  let mo: { at: Date; method: string | null } | null = row.mobile_verified_at ? { at: row.mobile_verified_at, method: row.mobile_method } : null;
  if (emailChanged) em = await reusable(userId, "email", v.email, user); // a changed e-mail loses its verification unless this exact one is already verified for this owner
  if (mobileChanged) mo = await reusable(userId, "mobile", v.mobile, user);
  const consentKept = !emailChanged && !mobileChanged; // new contact details need the owner's agreement again
  const r = (
    await db.$queryRawUnsafe<PocRow[]>(
      `UPDATE company_pocs SET full_name = $2, designation = $3, department = $4, email = $5, mobile = $6, email_verified_at = $7, email_method = $8, mobile_verified_at = $9, mobile_method = $10,
              consent_at = CASE WHEN $11::boolean THEN consent_at ELSE NULL END, consent_version = CASE WHEN $11::boolean THEN consent_version ELSE NULL END, updated_at = now()
        WHERE id = $1 RETURNING ${COLS}`,
      id, v.fullName, v.designation, v.department, v.email, v.mobile, em?.at ?? null, em?.method ?? null, mo?.at ?? null, mo?.method ?? null, consentKept,
    )
  )[0];
  if (emailChanged || mobileChanged) {
    // the codes sent for the old contact are void
    await db.$executeRawUnsafe(`UPDATE contact_codes SET consumed_at = now() WHERE poc_id = $1 AND consumed_at IS NULL`, id);
    await db.$executeRawUnsafe(`UPDATE contact_manual_requests SET status = 'cancelled', handled_at = now() WHERE poc_id = $1 AND status = 'pending'`, id);
  }
  await audit(userId, "poc_changed", r, { emailChanged, mobileChanged, emailVerificationKept: emailChanged ? Boolean(em) : undefined, mobileVerificationKept: mobileChanged ? Boolean(mo) : undefined });
  return shape(r);
}

export async function deletePoc(userId: string, id: number): Promise<void> {
  const row = await ownRow(userId, id);
  if (row.is_primary) throw new VerifyError(409, "The primary contact cannot be deleted. Change its details instead.", "PRIMARY");
  await db.$executeRawUnsafe(`DELETE FROM contact_codes WHERE poc_id = $1`, id);
  await db.$executeRawUnsafe(`DELETE FROM company_pocs WHERE id = $1`, id);
  await audit(userId, "poc_deleted", row, {});
}

/** The owner agrees (or withdraws) that this contact is shown publicly. Agreeing is only possible once something is verified: nothing unverified is ever offered for publication. */
export async function setConsent(userId: string, id: number, agree: boolean): Promise<Poc> {
  const row = await ownRow(userId, id);
  if (agree && !row.email_verified_at && !row.mobile_verified_at) throw new VerifyError(409, "Verify the e-mail or the mobile number first.", "NOT_VERIFIED");
  const r = (await db.$queryRawUnsafe<PocRow[]>(`UPDATE company_pocs SET consent_at = ${agree ? "now()" : "NULL"}, consent_version = $2, updated_at = now() WHERE id = $1 RETURNING ${COLS}`, id, agree ? CONSENT_VERSION : null))[0];
  await audit(userId, agree ? "consent_given" : "consent_withdrawn", r, { version: CONSENT_VERSION });
  return shape(r);
}

export async function setVisible(userId: string, id: number, visible: boolean): Promise<Poc> {
  const row = await ownRow(userId, id);
  const r = (await db.$queryRawUnsafe<PocRow[]>(`UPDATE company_pocs SET visible = $2, updated_at = now() WHERE id = $1 RETURNING ${COLS}`, id, visible))[0];
  await audit(userId, visible ? "poc_shown" : "poc_hidden", row, {});
  return shape(r);
}

// ---- e-mail code (sent through the mailbox that already sends the sign-in codes) ---------------------------------------------------------------------------------------------
/** The one place an e-mail leaves for verification. SMTP is the provider in use; Resend is ready for the day it is chosen (VERIFY_EMAIL_PROVIDER=resend with RESEND_API_KEY and RESEND_FROM). */
async function sendOtpEmail(to: string, code: string, company: string): Promise<void> {
  const subject = `Your Bidcore verification code: ${code}`;
  const text = `Your Bidcore verification code is ${code}\n\nIt works for ${CODE_MINUTES} minutes and only once. It confirms this e-mail address as a contact for ${company} on Bidcore. If you did not ask for it, ignore this e-mail.`;
  const html = `<p>Your Bidcore verification code is</p><p style="font-size:24px;letter-spacing:4px"><b>${code}</b></p><p>It works for ${CODE_MINUTES} minutes and only once. It confirms this e-mail address as a contact on Bidcore. If you did not ask for it, ignore this e-mail.</p>`;
  if (process.env.VERIFY_EMAIL_PROVIDER === "resend" && process.env.RESEND_API_KEY && process.env.RESEND_FROM) {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: process.env.RESEND_FROM, to, subject, text, html }) });
    if (!r.ok) throw new Error("resend failed");
    return;
  }
  await sendMail({ to, subject, text, html });
}

const num = (v: bigint | number | undefined | null) => Number(v ?? 0);

export async function sendEmailCode(userId: string, id: number): Promise<{ sentTo: string; expiresAt: string }> {
  const row = await ownRow(userId, id);
  if (!row.email) throw new VerifyError(400, "Add an e-mail address first.", "email");
  if (row.email_verified_at) throw new VerifyError(409, "This e-mail address is already verified.", "ALREADY");
  const c = (
    await db.$queryRawUnsafe<{ last: Date | null; hour: bigint; day: bigint; user_day: bigint }[]>(
      `SELECT MAX(created_at) FILTER (WHERE poc_id = $1) AS last,
              COUNT(*) FILTER (WHERE value = $2 AND created_at > now() - interval '1 hour') AS hour,
              COUNT(*) FILTER (WHERE value = $2 AND created_at > now() - interval '1 day') AS day,
              COUNT(*) FILTER (WHERE user_id = $3 AND created_at > now() - interval '1 day') AS user_day
         FROM contact_codes WHERE channel = 'email'`,
      id, row.email, userId,
    )
  )[0];
  if (c.last && Date.now() - c.last.getTime() < RESEND_GAP_SECONDS * 1000) throw new VerifyError(429, "Please wait a minute before asking for another code.", "WAIT");
  if (num(c.hour) >= EMAIL_CODES_PER_ADDRESS_PER_HOUR || num(c.day) >= EMAIL_CODES_PER_ADDRESS_PER_DAY || num(c.user_day) >= EMAIL_CODES_PER_USER_PER_DAY) throw new VerifyError(429, "Too many codes were asked for this address. Please try again later.", "LIMIT");
  const sent = num((await db.$queryRawUnsafe<{ n: number }[]>(`SELECT n FROM contact_usage WHERE day = CURRENT_DATE AND kind = 'email_sent'`))[0]?.n);
  if (sent >= emailDailyCap()) throw new VerifyError(503, "E-mail verification has reached today's limit. Please try again tomorrow.", "CAP");
  const code = makeEmailCode();
  await db.$executeRawUnsafe(`UPDATE contact_codes SET consumed_at = now() WHERE poc_id = $1 AND channel = 'email' AND consumed_at IS NULL`, id); // a new code cancels the old one
  await db.$executeRawUnsafe(
    `INSERT INTO contact_codes (poc_id, user_id, channel, value, code_hash, expires_at) VALUES ($1, $2, 'email', $3, $4, now() + make_interval(mins => $5::int))`,
    id, userId, row.email, hashCode(secret(), "email", code, `${id}|${row.email}`), CODE_MINUTES,
  );
  try {
    await sendOtpEmail(row.email, code, (await db.memberCompany.findUnique({ where: { userId }, select: { companyName: true } }))?.companyName ?? "your company");
  } catch {
    await db.$executeRawUnsafe(`UPDATE contact_codes SET consumed_at = now() WHERE poc_id = $1 AND channel = 'email' AND consumed_at IS NULL`, id);
    throw new VerifyError(502, "The e-mail could not be sent right now. Please try again shortly.", "MAIL_FAILED");
  }
  await bump("email_sent");
  return { sentTo: row.email, expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000).toISOString() };
}

export async function confirmEmailCode(userId: string, id: number, codeInput: unknown): Promise<Poc> {
  const row = await ownRow(userId, id);
  const code = cleanEmailCode(codeInput);
  const live = (
    await db.$queryRawUnsafe<{ id: bigint; code_hash: string; tries: number }[]>(
      `SELECT id, code_hash, tries FROM contact_codes WHERE poc_id = $1 AND channel = 'email' AND value = $2 AND consumed_at IS NULL AND expires_at > now() ORDER BY id DESC LIMIT 1`,
      id, row.email,
    )
  )[0];
  if (!live) throw new VerifyError(410, "The code has expired or was already used. Ask for a new one.", "EXPIRED");
  if (!code || !hashesEqual(hashCode(secret(), "email", code, `${id}|${row.email}`), live.code_hash)) {
    await db.$executeRawUnsafe(`UPDATE contact_codes SET tries = tries + 1, consumed_at = CASE WHEN tries + 1 >= $2::int THEN now() ELSE NULL END WHERE id = $1`, live.id, MAX_TRIES);
    throw new VerifyError(401, live.tries + 1 >= MAX_TRIES ? "Too many wrong codes. Ask for a new one." : "That code is not right.", "WRONG");
  }
  if (!(await db.$executeRawUnsafe(`UPDATE contact_codes SET consumed_at = now() WHERE id = $1 AND consumed_at IS NULL`, live.id))) throw new VerifyError(410, "The code was already used.", "EXPIRED"); // used once, even by two quick requests
  const r = (await db.$queryRawUnsafe<PocRow[]>(`UPDATE company_pocs SET email_verified_at = now(), email_method = 'email_otp', updated_at = now() WHERE id = $1 AND email = $2 RETURNING ${COLS}`, id, row.email))[0];
  if (!r) throw new VerifyError(409, "The e-mail address changed meanwhile. Ask for a new code.", "CHANGED");
  await bump("email_verified");
  await audit(userId, "email_verified", r, { method: "email_otp" });
  return shape(r);
}

// ---- mobile: a message the user sends on WhatsApp, or a manual check by Bidcore ---------------------------------------------------------------------------------------------------
export async function startMobile(userId: string, id: number): Promise<{ enabled: boolean; code?: string; link?: string; expiresAt?: string }> {
  const row = await ownRow(userId, id);
  if (!row.mobile) throw new VerifyError(400, "Add a mobile number first.", "mobile");
  if (row.mobile_verified_at) throw new VerifyError(409, "This mobile number is already verified.", "ALREADY");
  if (!whatsappOn()) return { enabled: false };
  const c = (
    await db.$queryRawUnsafe<{ hour: bigint; day: bigint; last: Date | null }[]>(
      `SELECT COUNT(*) FILTER (WHERE user_id = $1 AND created_at > now() - interval '1 hour') AS hour,
              COUNT(*) FILTER (WHERE value = $2 AND created_at > now() - interval '1 day') AS day,
              MAX(created_at) FILTER (WHERE poc_id = $3) AS last
         FROM contact_codes WHERE channel = 'mobile'`,
      userId, row.mobile, id,
    )
  )[0];
  if (c.last && Date.now() - c.last.getTime() < RESEND_GAP_SECONDS * 1000) throw new VerifyError(429, "Please wait a minute before asking for another code.", "WAIT");
  if (num(c.hour) >= MOBILE_CODES_PER_USER_PER_HOUR || num(c.day) >= MOBILE_CODES_PER_NUMBER_PER_DAY) throw new VerifyError(429, "Too many codes were asked for. Please try again later.", "LIMIT");
  await db.$executeRawUnsafe(`UPDATE contact_codes SET consumed_at = now() WHERE poc_id = $1 AND channel = 'mobile' AND consumed_at IS NULL`, id);
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = makeMobileCode();
    try {
      await db.$executeRawUnsafe(
        `INSERT INTO contact_codes (poc_id, user_id, channel, value, code_hash, expires_at) VALUES ($1, $2, 'mobile', $3, $4, now() + make_interval(mins => $5::int))`,
        id, userId, row.mobile, hashCode(secret(), "mobile", code), CODE_MINUTES,
      );
    } catch {
      continue; // the same code is open for someone else: make another
    }
    await bump("mobile_code");
    return { enabled: true, code, link: whatsappLink(process.env.WHATSAPP_BUSINESS_NUMBER as string, code), expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000).toISOString() };
  }
  throw new VerifyError(503, "A code could not be made right now. Please try again.", "BUSY");
}

/** What the WhatsApp webhook does with the messages in one call. Nothing is ever sent back. */
export async function handleInbound(messages: InboundMessage[]): Promise<{ verified: number; ignored: number; users: string[] }> {
  await ensureContactTables();
  let verified = 0;
  let ignored = 0;
  const users = new Set<string>();
  for (const m of messages) {
    const fresh = await db.$executeRawUnsafe(`INSERT INTO contact_inbound (message_id) VALUES ($1) ON CONFLICT DO NOTHING`, m.id);
    if (!fresh) {
      ignored++; // Meta delivers a message more than once at times
      continue;
    }
    const code = codeInMessage(m.text);
    if (!code) {
      ignored++;
      continue;
    }
    const live = (
      await db.$queryRawUnsafe<{ id: bigint; poc_id: bigint; value: string }[]>(
        `SELECT id, poc_id, value FROM contact_codes WHERE channel = 'mobile' AND code_hash = $1 AND consumed_at IS NULL AND expires_at > now()`,
        hashCode(secret(), "mobile", code),
      )
    )[0];
    if (!live) {
      ignored++;
      continue;
    }
    if (live.value !== m.from) {
      // someone else sent this code, or the number was typed wrongly: it does not verify, and repeated attempts end the code
      await db.$executeRawUnsafe(`UPDATE contact_codes SET tries = tries + 1, consumed_at = CASE WHEN tries + 1 >= $2::int THEN now() ELSE NULL END WHERE id = $1`, live.id, MAX_TRIES);
      await bump("mobile_wrong_sender");
      ignored++;
      continue;
    }
    if (!(await db.$executeRawUnsafe(`UPDATE contact_codes SET consumed_at = now() WHERE id = $1 AND consumed_at IS NULL`, live.id))) {
      ignored++;
      continue;
    }
    const r = (await db.$queryRawUnsafe<PocRow[]>(`UPDATE company_pocs SET mobile_verified_at = now(), mobile_method = 'whatsapp', updated_at = now() WHERE id = $1 AND mobile = $2 RETURNING ${COLS}`, Number(live.poc_id), m.from))[0];
    if (!r) {
      ignored++; // the number changed while the code was open
      continue;
    }
    await bump("mobile_verified");
    await audit("whatsapp", "mobile_verified", r, { method: "whatsapp" });
    if (r.owner_user_id) users.add(r.owner_user_id);
    verified++;
  }
  return { verified, ignored, users: [...users] };
}

/** The owner asks Bidcore to check the mobile number by hand (a call). An admin approves it; nothing is ever approved by itself. */
export async function requestManual(userId: string, id: number): Promise<void> {
  const row = await ownRow(userId, id);
  if (!row.mobile) throw new VerifyError(400, "Add a mobile number first.", "mobile");
  if (row.mobile_verified_at) throw new VerifyError(409, "This mobile number is already verified.", "ALREADY");
  const open = await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM contact_manual_requests WHERE poc_id = $1 AND status = 'pending'`, id);
  if (open.length) throw new VerifyError(409, "Bidcore already has your request. We will check the number soon.", "PENDING");
  await db.$executeRawUnsafe(`INSERT INTO contact_manual_requests (poc_id, value) VALUES ($1, $2)`, id, row.mobile);
  await bump("manual_requested");
  await audit(userId, "manual_requested", row, {});
}
export async function manualPending(userId: string): Promise<number[]> {
  await ensureContactTables();
  return (await db.$queryRawUnsafe<{ poc_id: bigint }[]>(`SELECT r.poc_id FROM contact_manual_requests r JOIN company_pocs p ON p.id = r.poc_id WHERE r.status = 'pending' AND p.owner_user_id = $1`, userId)).map((r) => Number(r.poc_id));
}

// ---- public: what a visitor or member may see ----------------------------------------------------------------------------------------------------------------------------
export interface PublicPoc {
  name: string | null;
  designation: string | null;
  department: string | null;
  email: string | null;
  mobile: string | null;
}
export interface PublicContacts {
  pocs: PublicPoc[];
  origin: Origin;
  contactVerified: boolean; // the primary contact has both channels verified (a user's company)
}
/** The additional contacts of a company that may be shown, with only the verified channels, and the badge facts. Admin contacts are shown as the admin entered them. */
export async function publicContacts(companyKey: string): Promise<PublicContacts> {
  const origin: Origin = companyKey.startsWith("member:") ? "user" : "admin";
  try {
    await ensureContactTables();
    const rows = await db.$queryRawUnsafe<PocRow[]>(`SELECT ${COLS} FROM company_pocs WHERE company_key = $1 ORDER BY is_primary DESC, id`, companyKey);
    const pocs: PublicPoc[] = [];
    let contactVerified = false;
    for (const r of rows) {
      const p = shape(r);
      if (p.isPrimary && p.origin === "user") {
        contactVerified = p.status === "contact_verified"; // the primary contact is the company's main contact in the directory, so it is not listed again
        continue;
      }
      const part = p.publicNow;
      if (!part.name) continue;
      pocs.push({ name: p.fullName, designation: p.designation || null, department: p.department, email: part.email ? p.email : null, mobile: part.mobile ? p.mobileShown : null });
    }
    return { pocs, origin, contactVerified };
  } catch {
    return { pocs: [], origin, contactVerified: false };
  }
}

// ---- admin ---------------------------------------------------------------------------------------------------------------------------------------------------------
/** The contacts of any company, for the admin. */
export async function adminList(companyId: number): Promise<{ company: { id: number; name: string; key: string; memberOwned: boolean }; pocs: Poc[] }> {
  await ensureContactTables();
  const company = await companyOfId(companyId);
  const pocs = (await db.$queryRawUnsafe<PocRow[]>(`SELECT ${COLS} FROM company_pocs WHERE company_key = $1 ORDER BY is_primary DESC, id`, company.key)).map(shape);
  return { company: { id: companyId, name: company.name, key: company.key, memberOwned: company.key.startsWith("member:") }, pocs };
}

async function companyOfId(companyId: number): Promise<{ key: string; name: string }> {
  const c = Number.isInteger(companyId) ? (await db.$queryRawUnsafe<{ key: string; name: string }[]>(`SELECT key, name FROM directory_companies WHERE id = $1`, companyId))[0] : undefined;
  if (!c) throw new AdminError(404, "NOT_FOUND", "No such company.");
  return c;
}

/** The admin adds or changes a contact for a company. No code is asked for; the change is recorded. A contact entered here is Admin Created, and it never becomes Contact Verified. A member's own contacts are theirs: the admin does not rewrite them here. */
export async function adminSave(admin: string, companyId: number, pocId: number | null, body: Record<string, unknown>): Promise<Poc> {
  await ensureContactTables();
  const company = await companyOfId(companyId);
  if (company.key.startsWith("member:")) throw new AdminError(409, "MEMBER_OWNED", "This company belongs to a member, who manages its contacts. Use Edit to change the company's own contact.");
  const full = cleanText(body.fullName, 120);
  const designation = cleanText(body.designation, 100);
  const email = normalizeEmail(body.email);
  const mobileGiven = typeof body.mobile === "string" && body.mobile.trim() !== "";
  const mobile = mobileGiven ? normalizeMobile(body.mobile) : "";
  if (full.length < 2) throw new AdminError(400, "BAD_NAME", "Enter the person's full name.");
  if (typeof body.email === "string" && body.email.trim() && !email) throw new AdminError(400, "BAD_EMAIL", "Enter a valid e-mail address, or leave it blank.");
  if (mobileGiven && !mobile) throw new AdminError(400, "BAD_MOBILE", "Enter a valid mobile number, or leave it blank.");
  if (!email && !mobile) throw new AdminError(400, "NO_CONTACT", "Give an e-mail address or a mobile number.");
  const dep = cleanDepartment(body.department);
  if (!dep.ok) throw new AdminError(400, "BAD_DEPARTMENT", "Choose a department from the list, or leave it blank.");
  const visible = body.visible !== false;
  if (pocId === null) {
    const count = num((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM company_pocs WHERE company_key = $1`, company.key))[0]?.n);
    if (count >= MAX_POCS_PER_COMPANY) throw new AdminError(409, "LIMIT", `A company can have up to ${MAX_POCS_PER_COMPANY} contacts.`);
    const r = (
      await db.$queryRawUnsafe<PocRow[]>(
        `INSERT INTO company_pocs (company_key, full_name, designation, department, email, mobile, is_primary, origin, created_by, visible) VALUES ($1, $2, $3, $4, $5, $6, $7, 'admin', $8, $9) RETURNING ${COLS}`,
        company.key, full, designation, dep.value, email ?? "", mobile ?? "", count === 0, admin, visible,
      )
    )[0];
    await audit(admin, "admin_poc_added", r, { company: company.name });
    return shape(r);
  }
  const before = await rowOf(pocId);
  if (!before || before.company_key !== company.key || before.origin !== "admin") throw new AdminError(404, "NOT_FOUND", "No such contact.");
  const r = (
    await db.$queryRawUnsafe<PocRow[]>(
      `UPDATE company_pocs SET full_name = $2, designation = $3, department = $4, email = $5, mobile = $6, visible = $7, updated_at = now() WHERE id = $1 RETURNING ${COLS}`,
      pocId, full, designation, dep.value, email ?? "", mobile ?? "", visible,
    )
  )[0];
  await audit(admin, "admin_poc_changed", r, { before: { email: before.email, mobile: before.mobile, full_name: before.full_name }, after: { email: r.email, mobile: r.mobile, full_name: r.full_name } });
  return shape(r);
}

export async function adminDelete(admin: string, companyId: number, pocId: number): Promise<void> {
  await ensureContactTables();
  const company = await companyOfId(companyId);
  const before = await rowOf(pocId);
  if (!before || before.company_key !== company.key || before.origin !== "admin") throw new AdminError(404, "NOT_FOUND", "No such contact.");
  await db.$executeRawUnsafe(`DELETE FROM company_pocs WHERE id = $1`, pocId);
  await audit(admin, "admin_poc_deleted", before, { full_name: before.full_name });
}

export interface ManualRequest {
  id: number;
  pocId: number;
  company: string;
  person: string;
  mobile: string;
  asked: string;
}
export async function manualQueue(): Promise<ManualRequest[]> {
  await ensureContactTables();
  const rows = await db.$queryRawUnsafe<{ id: bigint; poc_id: bigint; value: string; created_at: Date; full_name: string; company_key: string }[]>(
    `SELECT r.id, r.poc_id, r.value, r.created_at, p.full_name, p.company_key FROM contact_manual_requests r JOIN company_pocs p ON p.id = r.poc_id WHERE r.status = 'pending' ORDER BY r.id LIMIT 200`,
  );
  const out: ManualRequest[] = [];
  for (const r of rows) {
    const uid = r.company_key.startsWith("member:") ? r.company_key.slice(7) : "";
    const company = uid ? ((await db.memberCompany.findUnique({ where: { userId: uid }, select: { companyName: true } }))?.companyName ?? "(no company saved yet)") : r.company_key;
    out.push({ id: Number(r.id), pocId: Number(r.poc_id), company, person: r.full_name, mobile: displayMobile(r.value), asked: r.created_at.toISOString() });
  }
  return out;
}

/** The admin has phoned the number and it is the person's: the mobile is marked verified by hand (method manual_admin, with who and when). A request for a number that has since changed is refused. */
export async function manualResolve(admin: string, requestId: number, approve: boolean, note: unknown): Promise<string | null> {
  await ensureContactTables();
  const req = (await db.$queryRawUnsafe<{ id: bigint; poc_id: bigint; value: string }[]>(`SELECT id, poc_id, value FROM contact_manual_requests WHERE id = $1 AND status = 'pending'`, requestId))[0];
  if (!req) throw new AdminError(404, "NOT_FOUND", "That request was already handled.");
  const text = cleanText(note, 300) || null;
  const claimed = await db.$executeRawUnsafe(`UPDATE contact_manual_requests SET status = $2, handled_by = $3, handled_at = now(), note = $4 WHERE id = $1 AND status = 'pending'`, requestId, approve ? "approved" : "rejected", admin, text);
  if (!claimed) throw new AdminError(409, "HANDLED", "That request was already handled.");
  if (!approve) {
    await audit(admin, "manual_rejected", null, { requestId, note: text });
    return null;
  }
  const r = (await db.$queryRawUnsafe<PocRow[]>(`UPDATE company_pocs SET mobile_verified_at = now(), mobile_method = 'manual_admin', updated_at = now() WHERE id = $1 AND mobile = $2 RETURNING ${COLS}`, Number(req.poc_id), req.value))[0];
  if (!r) throw new AdminError(409, "CHANGED", "The number changed after the request, so it was not verified.");
  await bump("manual_approved");
  await audit(admin, "mobile_verified", r, { method: "manual_admin", requestId, note: text });
  return r.owner_user_id;
}

export interface UsageReport {
  enabled: { verification: boolean; whatsapp: boolean; emailProvider: string };
  emailCap: number;
  today: Record<string, number>;
  month: Record<string, number>;
  pending: number;
  recent: { at: string; actor: string; action: string; company: string | null }[];
}
export async function usageReport(): Promise<UsageReport> {
  await ensureContactTables();
  const sum = async (where: string) => Object.fromEntries((await db.$queryRawUnsafe<{ kind: string; n: bigint }[]>(`SELECT kind, SUM(n) AS n FROM contact_usage WHERE ${where} GROUP BY kind`)).map((r) => [r.kind, num(r.n)]));
  const recent = await db.$queryRawUnsafe<{ at: Date; actor: string; action: string; company_key: string | null }[]>(`SELECT at, actor, action, company_key FROM contact_audit ORDER BY id DESC LIMIT 30`);
  return {
    enabled: { verification: verificationOn(), whatsapp: whatsappOn(), emailProvider: process.env.VERIFY_EMAIL_PROVIDER === "resend" && process.env.RESEND_API_KEY ? "Resend" : "SMTP (the sign-in mailbox)" },
    emailCap: emailDailyCap(),
    today: await sum(`day = CURRENT_DATE`),
    month: await sum(`day >= date_trunc('month', CURRENT_DATE)`),
    pending: num((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM contact_manual_requests WHERE status = 'pending'`))[0]?.n),
    recent: recent.map((r) => ({ at: r.at.toISOString(), actor: r.actor, action: r.action, company: r.company_key })),
  };
}
