import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { downloadDecision } from "@/lib/software";

export const dynamic = "force-dynamic";

// The installer is offered only to a signed-in website account: no account, the visitor is sent to sign up / sign in and comes straight back here. Every download is
// noted against the account (who, which program, when), so Bidcore knows who installed it. The installer file itself is a public release file, so the real check that
// a program belongs to an account happens when the program connects to bidcore.in (the licence / trial gateway), not here.
export async function GET(req: NextRequest, { params }: { params: Promise<{ product: string }> }) {
  const { product } = await params;
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  const decision = downloadDecision(product, !!userId);
  if (decision.kind === "info") return NextResponse.redirect(new URL(decision.to, req.url), 302); // the desktop programs are paused: the old link leads to the information page
  if (decision.kind === "not-found") return NextResponse.json({ error: "This program is not available to download yet." }, { status: 404 });
  if (decision.kind === "sign-in") return NextResponse.redirect(new URL(decision.to, req.url), 302);
  try {
    await db.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS software_downloads (id SERIAL PRIMARY KEY, user_id TEXT NOT NULL, product TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await db.$executeRawUnsafe(`INSERT INTO software_downloads (user_id, product) VALUES ($1, $2)`, userId, decision.product);
  } catch {
    /* the record is a convenience: a database hiccup never blocks the download */
  }
  return NextResponse.redirect(decision.to, 302);
}
