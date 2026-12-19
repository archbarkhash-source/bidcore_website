// The admin's e-mails to a company: the standard texts (which the admin can edit and save), how they are filled in, and the checks on what the admin finally sends.
// No database and no network here, so it is unit-tested (scripts/admin-mail.test.ts).
import { isValidEmail } from "@/lib/email-domain";

export type MailKind = "completion" | "verification";
export const MAIL_KINDS: MailKind[] = ["completion", "verification"];
export const isMailKind = (v: unknown): v is MailKind => v === "completion" || v === "verification";

export interface MailTemplate {
  subject: string;
  body: string;
}

export const SUBJECT_MAX = 150;
export const BODY_MAX = 5000;
export const OUTREACH_NOTE_MAX = 600;

/** Words in a standard e-mail that are replaced for each company. */
export const PLACEHOLDERS: { token: string; meaning: string }[] = [
  { token: "{company}", meaning: "the company's name" },
  { token: "{percent}", meaning: "its profile completion, for example 62" },
  { token: "{missing}", meaning: "the list of what is missing (a bullet line for each)" },
  { token: "{link}", meaning: "the link where the company finishes its profile" },
  { token: "{note}", meaning: "the short note typed on the screen (empty when there is none)" },
];

export const DEFAULT_TEMPLATES: Record<MailKind, MailTemplate> = {
  completion: {
    subject: "Complete your Bidcore profile ({percent}% done)",
    body: [
      "Hello,",
      "",
      "{company} is listed on Bidcore, the contractor network behind Tender Connect, and its profile is {percent}% complete. Companies with a complete profile are found, trusted and invited to bid far more often.",
      "",
      "How to improve your profile:",
      "{missing}",
      "",
      "{note}Open your profile and complete it: {link}",
      "",
      "Thank you,",
      "Bidcore",
    ].join("\n"),
  },
  verification: {
    subject: "Your Bidcore profile: details needed for the Verified badge",
    body: [
      "Hello,",
      "",
      "We would like to give {company} the Verified badge on Bidcore. It tells builders and developers that your company's details were checked, and it helps you get invited to bid.",
      "",
      "To check your company we still need:",
      "{missing}",
      "",
      "{note}Please add them to your profile, or reply to this e-mail with them: {link}",
      "",
      "Thank you,",
      "Bidcore",
    ].join("\n"),
  },
};

export interface MailVars {
  company: string;
  percent: number | string;
  missing: string[];
  link: string;
  note?: string;
}

/** Fills a standard e-mail in for one company. Unknown {words} are left as they are, so a typing slip stays visible to the admin. */
export function renderTemplate(t: MailTemplate, v: MailVars): MailTemplate {
  const fill = (s: string) =>
    s
      .replace(/\{company\}/g, v.company)
      .replace(/\{percent\}/g, String(v.percent))
      .replace(/\{missing\}/g, v.missing.length ? v.missing.map((m) => `- ${m}`).join("\n") : "- (nothing: the profile looks complete)")
      .replace(/\{link\}/g, v.link)
      .replace(/\{note\}/g, v.note ? `${v.note}\n\n` : "");
  return { subject: fill(t.subject).replace(/\s+/g, " ").trim(), body: fill(t.body).replace(/\n{3,}/g, "\n\n").trim() };
}

const control = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
export const cleanSubject = (v: unknown): string => (typeof v === "string" ? v.replace(control, "").replace(/[\r\n]+/g, " ").trim().slice(0, SUBJECT_MAX) : "");
export const cleanBody = (v: unknown): string => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").replace(control, "").trim().slice(0, BODY_MAX) : "");

/** Why a message cannot be sent, or null. The admin may type any address (an individual's own), so the address itself is checked here. */
export function sendProblem(to: unknown, subject: string, body: string): string | null {
  const addr = typeof to === "string" ? to.trim() : "";
  if (!addr || addr.length > 120 || !isValidEmail(addr)) return "Type a valid e-mail address to send to.";
  if (!subject) return "The subject is empty.";
  if (!body) return "The message is empty.";
  return null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** The plain text the admin edited, as a simple e-mail: paragraphs, line breaks and the links made clickable (only http and https). */
export function bodyToHtml(body: string): string {
  const link = (line: string) =>
    esc(line).replace(/https?:\/\/[^\s<]+/g, (u) => {
      const trail = (u.match(/[.,;:!?)]+$/) ?? [""])[0];
      const url = trail ? u.slice(0, -trail.length) : u;
      return `<a href="${url}">${url}</a>${trail}`;
    });
  return body
    .split(/\n{2,}/)
    .map((p) => `<p>${p.split("\n").map(link).join("<br>")}</p>`)
    .join("");
}

/** What a company still needs to be checked for the Verified badge. Every item is something the admin verifies against a public record or the company itself. */
export function verificationGaps(c: {
  address: string | null;
  pincode: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  contact_name: string | null;
  designation: string | null;
  gstin: string | null;
  udyam: string | null;
}): string[] {
  const has = (v: string | null) => !!v && v.trim().length > 0;
  const out: string[] = [];
  if (!has(c.gstin) && !has(c.udyam)) out.push("Your GSTIN or Udyam registration number");
  if (!has(c.address) || !has(c.pincode)) out.push("Your full business address with the PIN code");
  if (!has(c.phone)) out.push("A phone number we can call to confirm the company");
  if (!has(c.email)) out.push("A company e-mail address");
  if (!has(c.website)) out.push("Your company website (or a page that shows the company, such as a social or directory page)");
  if (!has(c.contact_name) || !has(c.designation)) out.push("The name and designation of a contact person");
  return out;
}

export const OUTREACH_CHANNELS = ["WhatsApp", "LinkedIn", "Phone call", "E-mail sent outside the website", "In person", "Other"] as const;
export const isOutreachChannel = (v: unknown): v is (typeof OUTREACH_CHANNELS)[number] => typeof v === "string" && (OUTREACH_CHANNELS as readonly string[]).includes(v);
export const cleanOutreachNote = (v: unknown): string => (typeof v === "string" ? v.replace(control, "").trim().slice(0, OUTREACH_NOTE_MAX) : "");

/** The saved outreach texts for one outreach category are stored as one JSON text. Anything else stored there is ignored. */
export const OUTREACH_FIELDS = ["whatsapp", "linkedin", "email", "subject", "post", "comment"] as const;
export type OutreachField = (typeof OUTREACH_FIELDS)[number];
export function parseOutreachSaved(json: string | null | undefined): Partial<Record<OutreachField, string>> {
  if (!json) return {};
  try {
    const o = JSON.parse(json) as Record<string, unknown>;
    const out: Partial<Record<OutreachField, string>> = {};
    for (const f of OUTREACH_FIELDS) if (typeof o[f] === "string") out[f] = (o[f] as string).slice(0, 1500);
    return out;
  } catch {
    return {};
  }
}
export const outreachKey = (target: string) => `outreach:${target.replace(/[^a-z0-9_.-]/gi, "").slice(0, 60)}`;
