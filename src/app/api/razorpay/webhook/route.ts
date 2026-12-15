import { NextRequest, NextResponse } from "next/server";
import { razorpayWebhookSecret } from "@/lib/razorpay";
import { ID_PATTERN, paidRef, webhookSignatureOk, yearlyPrice } from "@/lib/razorpay-core";
import { markPaid, requestById } from "@/lib/software-requests";
import { notifyPaid } from "@/app/api/software-requests/verify/route";

export const dynamic = "force-dynamic";

// Razorpay's own server calls this when a payment is captured, so a payment is recorded even if the customer closed the browser. Only a call signed with the webhook secret counts,
// and only for the amount of the yearly price on a request that this site gave that very order.
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (raw.length > 100_000 || !webhookSignatureOk(raw, req.headers.get("x-razorpay-signature"), razorpayWebhookSecret())) return NextResponse.json({ error: "Not accepted." }, { status: 400 });
  let evt: { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number; currency?: string; status?: string; notes?: { request_id?: string } } } } };
  try {
    evt = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Not accepted." }, { status: 400 });
  }
  const p = evt.payload?.payment?.entity;
  if (evt.event !== "payment.captured" || !p || p.status !== "captured" || !p.id || !p.order_id || !ID_PATTERN.test(p.id) || !ID_PATTERN.test(p.order_id)) return NextResponse.json({ ok: true, ignored: true });
  const id = Number(p.notes?.request_id);
  if (!Number.isInteger(id) || id < 1) return NextResponse.json({ ok: true, ignored: true });
  const r = await requestById(id);
  if (!r || r.payment_ref !== `order:${p.order_id}`) return NextResponse.json({ ok: true, ignored: true }); // not an order this site made for this request
  if (p.currency !== "INR" || p.amount !== yearlyPrice(r.years || 1).totalPaise) return NextResponse.json({ ok: true, ignored: true });
  if (await markPaid(r.id, paidRef(p.id, p.order_id))) await notifyPaid(r.id, r.company, r.name, r.email, p.id);
  return NextResponse.json({ ok: true });
}
