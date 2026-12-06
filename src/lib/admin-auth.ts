import { createHash } from "node:crypto";
import { ADMIN_COOKIE, checkAdminSession } from "@/lib/admin-password-core";

// The website admin's sign-in state. With ADMIN_PASSWORD_HASH unset there is no admin (every admin address answers "not found").
export const adminConfigured = (): boolean => !!process.env.ADMIN_PASSWORD_HASH && !!process.env.SESSION_SECRET;

/** True when this cookie value is a valid admin sign-in. */
export const isAdminCookie = (value: string | undefined): boolean => adminConfigured() && checkAdminSession(value, process.env.SESSION_SECRET);

export const ADMIN_COOKIE_NAME = ADMIN_COOKIE;

/** A hash of the caller's network address (never the address itself), for counting wrong sign-ins. */
export function ipHashOf(headers: Headers): string {
  const ip = (headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`admin-login|${process.env.SESSION_SECRET ?? ""}|${ip}`).digest("hex").slice(0, 32);
}
