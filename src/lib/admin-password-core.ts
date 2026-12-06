// The website admin's sign-in: User ID + password. Pure rules (no database, no network), unit-tested. Design:
//  * The admin is NOT a member account. The credentials are a user ID (default "Admin", host setting ADMIN_USER_ID) and a password whose scrypt HASH is the host setting
//    ADMIN_PASSWORD_HASH, made by `npm run admin:password` on the owner's own computer. The password itself is never stored, sent to anyone or recoverable from the hash.
//  * A correct sign-in gives a short "signed in" cookie (HMAC with SESSION_SECRET, 8 hours). It carries no password.
//  * With ADMIN_PASSWORD_HASH unset there is no admin at all: every admin address answers "not found".
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "bidcore_admin";
export const ADMIN_SUBJECT = "admin";
export const ADMIN_SESSION_SECONDS = 8 * 60 * 60;
export const MIN_PASSWORD_LENGTH = 12;
const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 32;

/** "scrypt$N$r$p$salt$hash" (base64). */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password.normalize("NFKC"), salt, KEYLEN, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string | undefined): boolean {
  if (!stored || typeof password !== "string" || !password || password.length > 200) return false;
  const parts = stored.trim().split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [n, r, p] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
  if (![n, r, p].every((x) => Number.isInteger(x) && x > 0) || n > 1 << 20 || r > 16 || p > 4) return false;
  try {
    const salt = Buffer.from(parts[4], "base64");
    const expected = Buffer.from(parts[5], "base64");
    if (salt.length < 8 || expected.length < 16) return false; // a damaged or empty value must never verify
    const got = scryptSync(password.normalize("NFKC"), salt, expected.length, { N: n, r, p });
    return got.length === expected.length && timingSafeEqual(got, expected);
  } catch {
    return false;
  }
}

/** Whether a password is good enough to set: long, and not one repeated character. A length rule only: it cannot know a dictionary word. */
export function passwordProblem(pw: string): string | null {
  if (pw.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters (a few words with numbers is easy to remember).`;
  if (new Set(pw).size < 5) return "Use more different characters.";
  return null;
}

const digest = (s: string) => createHash("sha256").update(s.trim().toLowerCase()).digest();

/** The user ID is compared without regard to letter case and without leaking where it differs. `configured` is process.env.ADMIN_USER_ID (default "Admin"). */
export function isAdminUserId(input: unknown, configured: string | undefined): boolean {
  if (typeof input !== "string" || !input.trim() || input.length > 100) return false;
  return timingSafeEqual(digest(input), digest(configured?.trim() || "Admin"));
}

/** The whole check. The password is always verified (even when the ID is wrong) so the answer takes the same time either way. */
export function adminCredentialsOk(userId: unknown, password: unknown, env: { ADMIN_USER_ID?: string; ADMIN_PASSWORD_HASH?: string }): boolean {
  const idOk = isAdminUserId(userId, env.ADMIN_USER_ID);
  const pwOk = verifyPassword(typeof password === "string" ? password : "", env.ADMIN_PASSWORD_HASH);
  return idOk && pwOk;
}

const sign = (payload: string, secret: string) => createHmac("sha256", `admin-session|${secret}`).update(payload).digest("hex");

/** The cookie value that says "the admin signed in": subject.expires.signature. */
export function makeAdminSession(secret: string, now = Date.now()): string {
  const expires = Math.floor(now / 1000) + ADMIN_SESSION_SECONDS;
  const payload = `${ADMIN_SUBJECT}.${expires}`;
  return `${payload}.${sign(payload, secret)}`;
}

export function checkAdminSession(value: string | undefined, secret: string | undefined, now = Date.now()): boolean {
  if (!value || !secret) return false;
  const parts = value.split(".");
  if (parts.length !== 3 || parts[0] !== ADMIN_SUBJECT || Number(parts[1]) < Math.floor(now / 1000)) return false;
  const a = Buffer.from(parts[2]);
  const b = Buffer.from(sign(`${parts[0]}.${parts[1]}`, secret));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Wrong sign-ins allowed per window: per network address, and in all (so one person cannot lock the owner out for long, and a spread-out guess is still capped). */
export const LOGIN_FAILS_PER_IP = 5;
export const LOGIN_FAILS_IN_ALL = 40;
export const LOGIN_WINDOW_MINUTES = 15;
