// Forgot password for the website admin: pure rules (no database, no network), unit-tested. Design:
//  * The admin asks for a code on the sign-in screen. The code is e-mailed to the owner's address set on the host (never to an address typed on the screen), so a stranger who finds
//    the page learns nothing and can only cause a limited number of e-mails.
//  * The code is 8 digits, valid for 15 minutes, stored only as a keyed hash, and dies after 5 wrong tries or after one use. Asking for a new code cancels the old one.
//  * With the right code the admin chooses a new password (the same rules as `npm run admin:password`). Its hash is kept in the database and replaces the one set on the host.
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const RESET_CODE_DIGITS = 8;
export const RESET_MINUTES = 15;
export const RESET_MAX_TRIES = 5;
export const RESET_REQUESTS_PER_HOUR = 3;

/** A random code of RESET_CODE_DIGITS digits (leading zeros kept). */
export const makeResetCode = (): string => String(randomInt(0, 10 ** RESET_CODE_DIGITS)).padStart(RESET_CODE_DIGITS, "0");

/** What the admin typed, reduced to digits: spaces and dashes pasted along with the code are ignored. Anything not exactly the right length is not a code. */
export function cleanResetCode(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 40) return null;
  const d = v.replace(/[\s-]/g, "");
  return new RegExp(`^\\d{${RESET_CODE_DIGITS}}$`).test(d) ? d : null;
}

export const hashResetCode = (code: string, secret: string): string => createHmac("sha256", `admin-reset|${secret}`).update(code).digest("hex");

export function resetCodeMatches(code: string, storedHash: string, secret: string): boolean {
  const a = Buffer.from(hashResetCode(code, secret));
  const b = Buffer.from(storedHash);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** "b****@bidcoreai.com": enough for the owner to recognise the address, not enough to learn it. */
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!name || !domain) return "the owner's e-mail address";
  return `${name[0]}${"*".repeat(Math.min(Math.max(name.length - 1, 3), 6))}@${domain}`;
}
