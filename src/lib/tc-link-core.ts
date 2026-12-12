// Linking a website member to a company account that the installed Tender Connect already uses (no database, no network: unit-tested in scripts/tc-link.test.ts).
//
// The installed program asks bidcore.in for a short one-time code (it is authenticated by its licence, so it speaks for its own company account). The member signs in on
// the website and types the code. Nothing but that code links them, so one member can never claim another company's account by guessing a name or an e-mail address.
import { createHmac, randomInt } from "node:crypto";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0, O, 1, I, L: easy to read out and type
export const LINK_CODE_MINUTES = 15;
export const LINK_ATTEMPTS_PER_HOUR = 8;

/** A new code, shown as XXXX-XXXX (about 40 bits). */
export function newLinkCode(): string {
  const c = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${c.slice(0, 4)}-${c.slice(4)}`;
}

/** What a member typed, cleaned up: upper case, dash or spaces ignored. null when it cannot be a code. */
export function normaliseLinkCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const c = input.toUpperCase().replace(/[\s-]/g, "");
  return c.length === 8 && [...c].every((ch) => ALPHABET.includes(ch)) ? `${c.slice(0, 4)}-${c.slice(4)}` : null;
}

/** Only the hash of a code is stored. */
export const hashLinkCode = (code: string, secret: string): string => createHmac("sha256", `bidcore-link|${secret}`).update(code).digest("hex");

export type Role = "owner" | "member";
/** Who may do what in a company account on the website. The first person to link is the owner; the owner may add others later. */
export const canManageUsers = (role: Role): boolean => role === "owner";
