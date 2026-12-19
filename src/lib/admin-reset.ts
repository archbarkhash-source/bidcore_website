// The admin's forgot-password flow, on top of admin-reset-core. The new password's hash is kept in admin_credentials and, once there, wins over ADMIN_PASSWORD_HASH from the host.
import "server-only";
import { db } from "@/lib/db";
import { AdminError } from "@/lib/admin-tenders";
import { ensureSchema } from "@/lib/schema-version";
import { sendMail } from "@/lib/mail";
import { hashPassword, passwordProblem } from "@/lib/admin-password-core";
import { RESET_MAX_TRIES, RESET_MINUTES, RESET_REQUESTS_PER_HOUR, cleanResetCode, hashResetCode, makeResetCode, maskEmail, resetCodeMatches } from "@/lib/admin-reset-core";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS admin_credentials (id INTEGER PRIMARY KEY CHECK (id = 1), password_hash TEXT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS admin_reset_codes (
     id         BIGSERIAL PRIMARY KEY,
     code_hash  TEXT NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     expires_at TIMESTAMPTZ NOT NULL,
     tries      INTEGER NOT NULL DEFAULT 0,
     done       BOOLEAN NOT NULL DEFAULT FALSE
   )`,
];
const ready = () => ensureSchema("admin_reset", SCHEMA);
const secret = () => process.env.SESSION_SECRET as string;

/** Where the code goes: a host setting, never something typed on the sign-in screen. */
export const resetAddress = (): string => process.env.ADMIN_RESET_EMAIL || process.env.SOFTWARE_TO_EMAIL || process.env.DEMO_TO_EMAIL || "barkha@bidcoreai.com";

/** The hash the sign-in checks: the one saved by a reset, else the one set on the host. */
export async function currentPasswordHash(): Promise<string | undefined> {
  await ready();
  const r = (await db.$queryRawUnsafe<{ password_hash: string }[]>(`SELECT password_hash FROM admin_credentials WHERE id = 1`))[0];
  return r?.password_hash ?? process.env.ADMIN_PASSWORD_HASH;
}

/** E-mails a new code. The answer is the same whoever asks; only the number of codes per hour is limited. */
export async function requestReset(): Promise<{ sentTo: string }> {
  await ready();
  const n = Number((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT COUNT(*) AS n FROM admin_reset_codes WHERE created_at > now() - interval '1 hour'`))[0]?.n ?? 0);
  if (n >= RESET_REQUESTS_PER_HOUR) throw new AdminError(429, "TOO_MANY", "A code was asked for several times already. Please wait an hour, or use the code you were sent.");
  const code = makeResetCode();
  const to = resetAddress();
  await db.$executeRawUnsafe(`UPDATE admin_reset_codes SET done = TRUE WHERE NOT done`); // the new code cancels the old one
  await db.$executeRawUnsafe(`INSERT INTO admin_reset_codes (code_hash, expires_at) VALUES ($1, now() + make_interval(mins => $2::int))`, hashResetCode(code, secret()), RESET_MINUTES);
  try {
    await sendMail({
      to,
      subject: "Bidcore admin: your code to set a new password",
      text: `Your code to set a new admin password is ${code}\n\nIt works for ${RESET_MINUTES} minutes. If you did not ask for it, ignore this e-mail: your password has not changed.`,
      html: `<p>Your code to set a new admin password is</p><p style="font-size:24px;letter-spacing:4px"><b>${code}</b></p><p>It works for ${RESET_MINUTES} minutes. If you did not ask for it, ignore this e-mail: your password has not changed.</p>`,
    });
  } catch {
    await db.$executeRawUnsafe(`UPDATE admin_reset_codes SET done = TRUE WHERE NOT done`);
    throw new AdminError(502, "MAIL_FAILED", "The e-mail with the code could not be sent right now. Please try again shortly.");
  }
  return { sentTo: maskEmail(to) };
}

export type ResetResult = "ok" | "wrong" | "expired";

/** Checks the code and, if it is right, saves the new password. A wrong code counts a try on the live code; too many tries cancel it. */
export async function confirmReset(codeInput: unknown, password: unknown): Promise<ResetResult> {
  const code = cleanResetCode(codeInput);
  if (typeof password !== "string") throw new AdminError(400, "BAD_PASSWORD", "Choose a new password.");
  const problem = passwordProblem(password);
  if (problem) throw new AdminError(400, "BAD_PASSWORD", problem);
  if (password.length > 200) throw new AdminError(400, "BAD_PASSWORD", "Use at most 200 characters.");
  await ready();
  const live = (await db.$queryRawUnsafe<{ id: bigint; code_hash: string; tries: number }[]>(`SELECT id, code_hash, tries FROM admin_reset_codes WHERE NOT done AND expires_at > now() ORDER BY id DESC LIMIT 1`))[0];
  if (!live) return "expired";
  if (!code || !resetCodeMatches(code, live.code_hash, secret())) {
    await db.$executeRawUnsafe(`UPDATE admin_reset_codes SET tries = tries + 1, done = (tries + 1 >= $2::int) WHERE id = $1`, live.id, RESET_MAX_TRIES);
    return "wrong";
  }
  // the code is used up first, so two quick requests cannot both succeed
  const used = await db.$executeRawUnsafe(`UPDATE admin_reset_codes SET done = TRUE WHERE id = $1 AND NOT done`, live.id);
  if (!used) return "expired";
  await db.$executeRawUnsafe(
    `INSERT INTO admin_credentials (id, password_hash) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = now()`,
    hashPassword(password),
  );
  return "ok";
}
