// Storage and e-mail for inviting people to Tender Connect from a member's own network. Tables are created on first use (not in prisma/schema.prisma on purpose).
// Invited addresses are kept only as keyed hashes: enough to stop repeats and to honour "no more invitations", never a list of other people's e-mail addresses.
import "server-only";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import {
  INVITE_EMAILS_PER_DAY,
  emailHash,
  inviteLink,
  inviteText,
  isInviteCode,
  newInviteCode,
  optOutToken,
} from "@/lib/invite-core";
import { withSrc } from "@/lib/acquisition-core";

const secret = () => process.env.SESSION_SECRET || "bidcore";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS invite_codes (
     user_id    TEXT PRIMARY KEY,
     code       TEXT NOT NULL UNIQUE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS invite_emails (
     id         SERIAL PRIMARY KEY,
     inviter_id TEXT NOT NULL,
     email_hash TEXT NOT NULL,
     sent_at    TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS invite_emails_inviter ON invite_emails (inviter_id, sent_at)`,
  `CREATE INDEX IF NOT EXISTS invite_emails_hash ON invite_emails (email_hash)`,
  `CREATE TABLE IF NOT EXISTS invite_optout (
     email_hash TEXT PRIMARY KEY,
     at         TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS invite_joins (
     user_id    TEXT PRIMARY KEY,
     code       TEXT NOT NULL,
     inviter_id TEXT NOT NULL,
     joined_at  TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS invite_joins_inviter ON invite_joins (inviter_id)`,
];
let ready = false;
async function ensure() {
  if (ready) return;
  for (const sql of SCHEMA) await db.$executeRawUnsafe(sql);
  ready = true;
}

/** The member's own invite code; made the first time it is asked for. */
export async function codeFor(userId: string): Promise<string> {
  await ensure();
  const have = await db.$queryRawUnsafe<{ code: string }[]>(`SELECT code FROM invite_codes WHERE user_id = $1`, userId);
  if (have[0]) return have[0].code;
  for (let i = 0; i < 5; i++) {
    const rows = await db.$queryRawUnsafe<{ code: string }[]>(
      `INSERT INTO invite_codes (user_id, code) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING code`,
      userId,
      newInviteCode(),
    );
    if (rows[0]) return rows[0].code;
    const again = await db.$queryRawUnsafe<{ code: string }[]>(`SELECT code FROM invite_codes WHERE user_id = $1`, userId);
    if (again[0]) return again[0].code; // another request made it first
  }
  throw new Error("could not make an invite code");
}

/** Who a code belongs to, for the sign-up banner ("Asha of Acme invites you"). Null for an unknown or malformed code. */
export async function inviterOf(code: unknown): Promise<{ name: string; company: string } | null> {
  if (!isInviteCode(code)) return null;
  try {
    await ensure();
    const r = await db.$queryRawUnsafe<{ name: string; company: string }[]>(
      `SELECT u.name, u."companyName" AS company FROM invite_codes c JOIN users u ON u.id = c.user_id WHERE c.code = $1`,
      code,
    );
    return r[0] ? { name: r[0].name.split(" ")[0], company: r[0].company } : null;
  } catch {
    return null;
  }
}

/** A new member who signed up through an invite link: remembered once, never for the inviter themself. Never fails the sign-up. */
export async function recordJoin(newUserId: string, code: unknown): Promise<void> {
  if (!isInviteCode(code)) return;
  try {
    await ensure();
    await db.$executeRawUnsafe(
      `INSERT INTO invite_joins (user_id, code, inviter_id) SELECT $1, c.code, c.user_id FROM invite_codes c WHERE c.code = $2 AND c.user_id <> $1 ON CONFLICT DO NOTHING`,
      newUserId,
      code,
    );
  } catch {
    /* the invitation count is a convenience */
  }
}

export interface InviteStats {
  code: string;
  link: string;
  sentToday: number;
  joined: number;
}
export async function statsFor(userId: string, site: string): Promise<InviteStats> {
  const code = await codeFor(userId);
  const [sent, joined] = await Promise.all([
    db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM invite_emails WHERE inviter_id = $1 AND sent_at > now() - interval '24 hours'`, userId),
    db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM invite_joins WHERE inviter_id = $1`, userId),
  ]);
  return { code, link: inviteLink(site, code), sentToday: Number(sent[0]?.n ?? 0), joined: Number(joined[0]?.n ?? 0) };
}

export class InviteError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export interface SendResult {
  sent: string[];
  skipped: { text: string; why: string }[];
}

/** E-mails the invitation to each address (one separate e-mail each, the member as reply-to). Skips an address that opted out or that this member invited in the last 30 days. */
export async function sendInvites(userId: string, emails: string[], note: string, site: string): Promise<SendResult> {
  await ensure();
  const me = (await db.$queryRawUnsafe<{ name: string; email: string; company: string }[]>(`SELECT name, email, "companyName" AS company FROM users WHERE id = $1`, userId))[0];
  if (!me) throw new InviteError(401, "Please sign in first.");
  const used = Number((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM invite_emails WHERE inviter_id = $1 AND sent_at > now() - interval '24 hours'`, userId))[0]?.n ?? 0);
  if (used + emails.length > INVITE_EMAILS_PER_DAY) {
    throw new InviteError(429, `You can send ${INVITE_EMAILS_PER_DAY} invitations by e-mail a day; ${Math.max(INVITE_EMAILS_PER_DAY - used, 0)} left today. Share the link on WhatsApp or LinkedIn for more.`);
  }
  const link = withSrc(inviteLink(site, await codeFor(userId)), "email", "member"); // tagged, so the admin dashboard can tell which channel brought a sign-up
  const result: SendResult = { sent: [], skipped: [] };
  for (const email of emails) {
    const hash = emailHash(email, secret());
    const blocked = await db.$queryRawUnsafe<{ why: string }[]>(
      `SELECT 'opted out' AS why FROM invite_optout WHERE email_hash = $1
       UNION ALL SELECT 'already invited' FROM invite_emails WHERE inviter_id = $2 AND email_hash = $1 AND sent_at > now() - interval '30 days' LIMIT 1`,
      hash,
      userId,
    );
    if (blocked[0]) {
      result.skipped.push({ text: email, why: blocked[0].why === "opted out" ? "has asked not to receive these invitations" : "you invited them in the last 30 days" });
      continue;
    }
    const text = inviteText({ name: me.name, company: me.company, link, note });
    const stop = `${site}/invite-stop?e=${encodeURIComponent(email)}&t=${optOutToken(email, secret())}`;
    try {
      await sendMail({
        to: email,
        replyTo: me.email,
        subject: `${me.name} invites you to Bidcore Tender Connect`,
        text: `${text}\n\nIt is free. Reply to this e-mail to reach ${me.name}.\n\nNo more invitations like this: ${stop}`,
        html: `<p>${esc(text).replace(/\n/g, "<br>")}</p><p><a href="${esc(link)}" style="display:inline-block;background:#000;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:600">Create your free profile</a></p>` +
          `<p style="color:#64748b;font-size:12px">It is free. Reply to this e-mail to reach ${esc(me.name)}.<br><a href="${esc(stop)}">I do not want invitations like this</a></p>`,
      });
      await db.$executeRawUnsafe(`INSERT INTO invite_emails (inviter_id, email_hash) VALUES ($1, $2)`, userId, hash);
      result.sent.push(email);
    } catch {
      result.skipped.push({ text: email, why: "the e-mail could not be sent" });
    }
  }
  return result;
}

/** "No more invitations": the address will not be e-mailed an invitation by anyone again. */
export async function optOut(hash: string): Promise<void> {
  await ensure();
  await db.$executeRawUnsafe(`INSERT INTO invite_optout (email_hash) VALUES ($1) ON CONFLICT DO NOTHING`, hash);
}
