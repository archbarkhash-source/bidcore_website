import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "bidcore_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET is not set");
  return s;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("hex");
}

export function createSessionValue(userId: string): string {
  const expires = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS;
  const payload = `${userId}.${expires}`;
  return `${payload}.${sign(payload)}`;
}

export function readSessionUserId(value: string | undefined): string | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [userId, expires, sig] = parts;
  const expected = sign(`${userId}.${expires}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(expires) < Math.floor(Date.now() / 1000)) return null;
  return userId;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: MAX_AGE_SECONDS,
};

/** The sign-in is shared by www.bidcore.in and app.bidcore.in: on any bidcore.in address the cookie is set for .bidcore.in. Elsewhere (localhost, preview addresses) it stays host-only. */
export function cookieDomainFor(host: string | null | undefined): string | undefined {
  const h = (host ?? "").split(":")[0].toLowerCase();
  return h === "bidcore.in" || h.endsWith(".bidcore.in") ? ".bidcore.in" : undefined;
}

export function sessionCookieOptionsFor(host: string | null | undefined) {
  const domain = cookieDomainFor(host);
  return domain ? { ...sessionCookieOptions, domain } : sessionCookieOptions;
}

/** Set-Cookie lines that remove the sign-in cookie both as the old host-only cookie and as the shared .bidcore.in one. */
export function clearSessionCookieHeaders(host: string | null | undefined): string[] {
  const base = `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
  const domain = cookieDomainFor(host);
  return domain ? [base, `${base}; Domain=${domain}`] : [base];
}
