import { NextRequest, NextResponse } from "next/server";
import { sendMail } from "@/lib/mail";
import { allow } from "@/lib/rate-limit";
import { razorpayKeySecret } from "@/lib/razorpay";
import { ID_PATTERN, checkoutSignatureOk, orderRef, paidRef } from "@/lib/razorpay-core";
import { markPaid, requestFor } from "@/lib/software-requests";

export const dynamic = "force-dynamic";

// Step 3: the checkout window gives the browser the order id, payment id and a signature made with the secret key. Only a payment whose signature checks out, for the order this
// site created for THIS request, is recorded as paid. The webhook (api/razorpay/webhook) records the same payment if the browser never comes back.
export async function POST(req: NextRequest) {
  let b: { id?: unknown; email?: unknown; razorpay_order_id?: unknown; razorpay_payment_id?: unknown; razorpay_signature?: unknown };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const caller = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allow(`pay-verify:${caller}`, 20)) return NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
  const id = Number(b.id);
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 200) : "";
  const orderId = typeof b.razorpay_order_id === "string" ? b.razorpay_order_id : "";
  const paymentId = typeof b.razorpay_payment_id === "string" ? b.razorpay_payment_id : "";
  const signature = typeof b.razorpay_signature === "string" ? b.razorpay_signature : "";
  if (!Number.isInteger(id) || id < 1 || !email || !ID_PATTERN.test(orderId) || !ID_PATTERN.test(paymentId) || !signature) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  if (!checkoutSignatureOk(orderId, paymentId, signature, razorpayKeySecret())) return NextResponse.json({ error: "The payment could not be confirmed." }, { status: 400 });
  const r = await requestFor(id, email);
  if (!r) return NextResponse.json({ error: "We could not find that request." }, { status: 404 });
  if (r.payment_status === "paid") return NextResponse.json({ ok: true, already: true });
  if (r.payment_ref !== orderRef(orderId)) return NextResponse.json({ error: "This payment does not belong to this request." }, { status: 400 });

  if (await markPaid(r.id, paidRef(paymentId, orderId))) await notifyPaid(r.id, r.company, r.name, r.email, paymentId);
  return NextResponse.json({ ok: true });
}

export async function notifyPaid(id: number, company: string, name: string, email: string, paymentId: string) {
  try {
    await sendMail({
      to: process.env.SOFTWARE_TO_EMAIL || process.env.DEMO_TO_EMAIL || "barkha@bidcoreai.com",
      replyTo: email,
      subject: `PAID - software subscription request #${id}: ${company}`,
      text: `Request #${id} was paid online (Razorpay payment ${paymentId}).\nCompany: ${company}\nName: ${name}\nEmail: ${email}\n\nIssue the licence with the licence generator, then: npm run requests -- issued ${id} --license <id>`,
      html: `<p>Request <b>#${id}</b> was paid online (Razorpay payment ${paymentId.replace(/[^A-Za-z0-9_]/g, "")}).</p><p>Company: ${company.replace(/[&<>"']/g, "")}<br>Name: ${name.replace(/[&<>"']/g, "")}<br>Email: ${email.replace(/[&<>"']/g, "")}</p><p>Issue the licence with the licence generator, then run <code>npm run requests -- issued ${id} --license &lt;id&gt;</code></p>`,
    });
  } catch {
    // the payment is saved either way: `npm run requests` lists it as paid
  }
}
