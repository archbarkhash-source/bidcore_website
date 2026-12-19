// The admin writes to one company at a time: the standard e-mail is filled in for that company, the admin edits the address, the subject and the text, and sends it (as often as
// wanted: this is the "send again" path). Every send, and every outreach the admin notes by hand (a WhatsApp, a call...), goes into the company's history.
import "server-only";
import { db } from "@/lib/db";
import { AdminError, adminAudit } from "@/lib/admin-tenders";
import { sendMail } from "@/lib/mail";
import { inviteLink } from "@/lib/invite-core";
import { emailHash, optOutToken } from "@/lib/invite-hash";
import { withSrc } from "@/lib/acquisition-core";
import { ensure, SELECT, measure, secret, type Row } from "@/lib/admin-completion";
import { bodyToHtml, cleanBody, cleanOutreachNote, cleanSubject, isOutreachChannel, renderTemplate, sendProblem, verificationGaps, type MailKind } from "@/lib/admin-mail-core";
import { getTemplate, logMail, historyOf, ensureMailTables } from "@/lib/admin-mail-store";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

async function load(id: number): Promise<Row> {
  await ensure();
  if (!Number.isInteger(id) || id < 1) throw new AdminError(400, "BAD_ID", "Choose a company.");
  const r = (await db.$queryRawUnsafe<Row[]>(`${SELECT} WHERE d.id = $1`, id))[0];
  if (!r) throw new AdminError(404, "NOT_FOUND", "No such company.");
  return r;
}

/** What the e-mail to this company says before the admin changes anything. */
export interface Preview {
  company: { id: number; name: string; member: boolean; percent: number };
  to: string;
  subject: string;
  body: string;
  custom: boolean; // the standard e-mail is the admin's own saved text
  lastSentAt: string | null;
}

function linkFor(kind: MailKind, r: Row, site: string): string {
  const member = r.key.startsWith("member:");
  if (kind === "verification") return withSrc(member ? `${site}/my-company` : inviteLink(site, null), "email", "admin");
  return withSrc(member ? `${site}/add-company` : inviteLink(site, null), "email", "admin");
}

export async function previewMail(kind: MailKind, id: number, note: string, site: string): Promise<Preview> {
  const r = await load(id);
  const c = measure(r);
  const t = await getTemplate(kind);
  const missing = kind === "verification" ? verificationGaps(r) : c.tips.map((x) => `${x.tip} (+${x.gain}%)`);
  const mail = renderTemplate(t, { company: r.name, percent: c.percent, missing, link: linkFor(kind, r, site), note: note });
  return {
    company: { id: r.id, name: r.name, member: r.key.startsWith("member:"), percent: c.percent },
    to: (r.member_email ?? r.email ?? "").trim().toLowerCase(),
    subject: mail.subject,
    body: mail.body,
    custom: t.custom,
    lastSentAt: r.last_sent_at ? r.last_sent_at.toISOString() : null,
  };
}

export interface SendInput {
  kind: MailKind;
  id: number;
  to: unknown;
  subject: unknown;
  body: unknown;
}

/** Sends the e-mail exactly as the admin edited it (the unsubscribe line is added at the end). A person who asked for no more e-mails is never written to, whoever asks. */
export async function sendCompanyMail(i: SendInput, admin: string, site: string): Promise<{ to: string }> {
  const r = await load(i.id);
  const subject = cleanSubject(i.subject);
  const body = cleanBody(i.body);
  const problem = sendProblem(i.to, subject, body);
  if (problem) throw new AdminError(400, "BAD_MAIL", problem);
  const to = String(i.to).trim().toLowerCase();
  if ((await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM invite_optout WHERE email_hash = $1`, emailHash(to, secret()))).length) {
    throw new AdminError(409, "OPTED_OUT", "This address asked not to receive these e-mails, so nothing was sent.");
  }
  const stop = `${site}/invite-stop?e=${encodeURIComponent(to)}&t=${optOutToken(to, secret())}`;
  try {
    await sendMail({
      to,
      subject,
      text: `${body}\n\nNo more e-mails like this: ${stop}`,
      html: `${bodyToHtml(body)}<p style="color:#64748b;font-size:12px"><a href="${esc(stop)}">I do not want e-mails like this</a></p>`,
    });
  } catch {
    throw new AdminError(502, "MAIL_FAILED", "The e-mail could not be sent right now. Please try again.");
  }
  await logMail({ companyKey: r.key, companyId: r.id, kind: i.kind, to, subject, body, via: "individual", by: admin });
  if (i.kind === "completion") {
    await db.$executeRawUnsafe(`INSERT INTO profile_requests (company_key) VALUES ($1) ON CONFLICT (company_key) DO UPDATE SET last_sent_at = now(), times = profile_requests.times + 1`, r.key);
  }
  await adminAudit(admin, `company_mail_${i.kind}`, r.id, null, { to });
  return { to };
}

/** The admin notes an outreach made outside the website (a WhatsApp, a LinkedIn message, a call) so the history of the company is complete. */
export async function recordOutreach(id: number, channel: unknown, note: unknown, admin: string): Promise<void> {
  const r = await load(id);
  if (!isOutreachChannel(channel)) throw new AdminError(400, "BAD_CHANNEL", "Choose how you reached the company.");
  const text = cleanOutreachNote(note);
  await logMail({ companyKey: r.key, companyId: r.id, kind: "outreach", channel, subject: null, body: text || null, via: "manual", by: admin });
  await adminAudit(admin, "company_outreach_note", r.id, null, { channel });
}

export async function historyFor(id: number) {
  const r = await load(id);
  await ensureMailTables();
  return { company: { id: r.id, name: r.name }, ...(await historyOf(r.key)) };
}
