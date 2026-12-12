// Inviting people to Tender Connect from the member's own network.
//   GET  -> {signedIn, name, company, code, link, sentToday, joined}  (signed out: only the generic link)
//   POST {emails, note} -> e-mails the invitation to each address (signed-in members only; same-site requests only)
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { SITE_URL } from "@/lib/bidcore-api";
import { db } from "@/lib/db";
import { INVITE_EMAILS_PER_DAY, INVITE_EMAILS_PER_SEND, cleanNote, inviteLink, parseInviteEmails } from "@/lib/invite-core";
import { InviteError, sendInvites, statsFor } from "@/lib/invites";
import { allow } from "@/lib/rate-limit";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) return json(200, { signedIn: false, link: inviteLink(SITE_URL, null) });
  try {
    const me = await db.user.findUnique({ where: { id: userId }, select: { name: true, companyName: true } });
    if (!me) return json(200, { signedIn: false, link: inviteLink(SITE_URL, null) });
    return json(200, { signedIn: true, name: me.name, company: me.companyName, perDay: INVITE_EMAILS_PER_DAY, ...(await statsFor(userId, SITE_URL)) });
  } catch {
    // the invite tables are not reachable: the plain link still works
    return json(200, { signedIn: false, link: inviteLink(SITE_URL, null) });
  }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return json(403, { error: "This request did not come from this website." });
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) return json(401, { error: "Please sign in first." });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse((await req.text()).slice(0, 5000));
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  if (!allow(`netinvite:${userId}`, 10, 60 * 60 * 1000)) return json(429, { error: "Too many sends in the last hour. Please try again later." });
  try {
    const me = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!me) return json(401, { error: "Please sign in first." });
    const parsed = parseInviteEmails(body.emails, me.email);
    if (parsed.emails.length === 0) return json(400, { error: parsed.skipped.length ? "None of those addresses can be invited." : "Type at least one e-mail address.", skipped: parsed.skipped });
    if (parsed.emails.length > INVITE_EMAILS_PER_SEND) return json(400, { error: `Send up to ${INVITE_EMAILS_PER_SEND} e-mails at a time.` });
    const r = await sendInvites(userId, parsed.emails, cleanNote(body.note), SITE_URL);
    return json(200, { ok: true, sent: r.sent, skipped: [...parsed.skipped, ...r.skipped] });
  } catch (e) {
    if (e instanceof InviteError) return json(e.status, { error: e.message });
    return json(503, { error: "The invitations could not be sent right now. Please try again." });
  }
}
