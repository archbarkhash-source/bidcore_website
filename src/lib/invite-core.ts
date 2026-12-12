// The rules of inviting someone to Tender Connect from a member's own network (e-mail, WhatsApp, LinkedIn or a plain link). No database here.
import { createHash, createHmac } from "node:crypto";
import { isBusinessEmail, isValidEmail } from "@/lib/email-domain";

export const INVITE_EMAILS_PER_SEND = 10;
export const INVITE_EMAILS_PER_DAY = 20;
export const INVITE_NOTE_MAX = 400;

// the same readable alphabet as the account link codes: no 0/O, 1/I/L
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** A member's personal invite code: 8 characters, kept in the link as ?ref=. */
export function newInviteCode(bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(8))): string {
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}
export const isInviteCode = (v: unknown): v is string => typeof v === "string" && new RegExp(`^[${ALPHABET}]{8}$`).test(v);

/** The page a person lands on from an invite: the Tender Connect sign-up, with the inviter's code when there is one. */
export function inviteLink(site: string, code: string | null): string {
  const qs = new URLSearchParams({ product: "tender-connect" });
  if (code) qs.set("ref", code);
  return `${site.replace(/\/$/, "")}/sign-in?${qs}`;
}

export interface Parsed {
  emails: string[];
  skipped: { text: string; why: string }[];
}

/** Reads the addresses a member typed (separated by commas, semicolons, spaces or lines). Own address, duplicates, malformed and free-mailbox addresses are left out with the reason:
 *  a free mailbox (Gmail ...) cannot sign up here, so an invitation to one would only lead to a refusal. */
export function parseInviteEmails(input: unknown, own: string): Parsed {
  const out: Parsed = { emails: [], skipped: [] };
  if (typeof input !== "string" && !Array.isArray(input)) return out;
  const raw = (Array.isArray(input) ? input.map(String) : [input]).join("\n").split(/[\s,;]+/).map((s) => s.replace(/^<|>$/g, "").trim()).filter(Boolean);
  const seen = new Set<string>();
  for (const text of raw) {
    const e = text.toLowerCase();
    if (seen.has(e)) continue;
    seen.add(e);
    if (e.length > 120 || !isValidEmail(e)) out.skipped.push({ text, why: "not an e-mail address" });
    else if (e === own.trim().toLowerCase()) out.skipped.push({ text, why: "your own address" });
    else if (!isBusinessEmail(e)) out.skipped.push({ text, why: "a personal mailbox (Gmail, Outlook, Yahoo...) cannot sign up; use their company address" });
    else out.emails.push(e);
  }
  return out;
}

export const cleanNote = (v: unknown): string => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, INVITE_NOTE_MAX) : "");

/** Only a hash of an invited address is kept (to stop repeats and to honour "no more invitations"), never the address. */
export const emailHash = (email: string, secret: string): string => createHmac("sha256", secret).update(`invite:${email.trim().toLowerCase()}`).digest("hex");
/** The token in the "no more invitations" link of an e-mail: it proves the link was made by this site for this address. */
export const optOutToken = (email: string, secret: string): string => createHash("sha256").update(`${emailHash(email, secret)}:stop:${secret}`).digest("hex").slice(0, 32);
export const optOutHashFromToken = (hash: string, token: string, secret: string): boolean => createHash("sha256").update(`${hash}:stop:${secret}`).digest("hex").slice(0, 32) === token;

/** The message that goes out on WhatsApp / LinkedIn / by e-mail, the same words everywhere. */
export function inviteText(o: { name: string; company: string; link: string; note?: string }): string {
  const who = o.company ? `${o.name} of ${o.company}` : o.name;
  return [
    `${who} invites you to Bidcore Tender Connect.`,
    o.note ? `\n"${o.note}"\n` : "",
    `Create your free company profile to be found by builders and developers and to receive tender invitations and quotation requests: ${o.link}`,
  ]
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Links that open each app with the message ready. LinkedIn takes only an address to share, so the message is copied for a LinkedIn message instead. */
export function shareLinks(text: string, link: string, subject = "Join me on Bidcore Tender Connect") {
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(text)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`,
    email: `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`,
  };
}
