// The WhatsApp Cloud API webhook, used only to RECEIVE the message a user sends to Bidcore to verify their mobile number. Nothing is ever sent back: no reply, no confirmation.
//   GET  ?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...  -> Meta's one-time check of the address
//   POST (signed by Meta with the app secret in X-Hub-Signature-256)  -> the messages
// With the WhatsApp check switched off, or without its settings, this address answers "not found".
import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { inboundMessages, verifyMetaSignature } from "@/lib/contact-verify-core";
import { handleInbound, whatsappOn } from "@/lib/contact-verify";
import { resyncMemberContact } from "@/lib/contact-sync";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!whatsappOn() || !token) return new NextResponse("Not found", { status: 404 });
  const sp = new URL(req.url).searchParams;
  const given = Buffer.from(sp.get("hub.verify_token") ?? "");
  const want = Buffer.from(token);
  const ok = sp.get("hub.mode") === "subscribe" && given.length === want.length && timingSafeEqual(given, want);
  return ok ? new NextResponse(sp.get("hub.challenge") ?? "", { status: 200, headers: { "Content-Type": "text/plain" } }) : new NextResponse("Forbidden", { status: 403 });
}

export async function POST(req: NextRequest) {
  if (!whatsappOn()) return new NextResponse("Not found", { status: 404 });
  const raw = await req.text();
  if (raw.length > 200_000) return new NextResponse("Too large", { status: 413 });
  if (!verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"), process.env.WHATSAPP_APP_SECRET)) return new NextResponse("Forbidden", { status: 403 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return new NextResponse("Bad request", { status: 400 });
  }
  try {
    const res = await handleInbound(inboundMessages(body));
    for (const u of res.users) await resyncMemberContact(u);
  } catch {
    return new NextResponse("Try again", { status: 503 }); // Meta sends the message again later
  }
  return NextResponse.json({ ok: true });
}
