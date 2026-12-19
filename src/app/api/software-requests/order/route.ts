import { NextRequest, NextResponse } from "next/server";
import { allow } from "@/lib/rate-limit";
import { createOrder, razorpayConfigured, razorpayKeyId } from "@/lib/razorpay";
import { orderRef, rupees, yearlyPrice } from "@/lib/razorpay-core";
import { requestFor, setOrder } from "@/lib/software-requests";
import { DESKTOP_PAUSED, productOf } from "@/lib/software";

export const dynamic = "force-dynamic";

// Step 2 of "Pay the yearly subscription": for a request the visitor just made (its number AND e-mail), create a Razorpay order for the yearly price and return what the checkout
// window needs. The amount is set here, never by the browser. 404 while the payment keys are not set up (the request form then works as before).
export async function POST(req: NextRequest) {
  if (DESKTOP_PAUSED) return NextResponse.json({ error: "Licence purchase is not available." }, { status: 410 }); // the desktop programs are paused: nothing can be bought or requested
  if (!razorpayConfigured()) return NextResponse.json({ error: "Online payment is not available yet." }, { status: 404 });
  let body: { id?: unknown; email?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const caller = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allow(`pay-order:${caller}`, 10)) return NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
  const id = Number(body.id);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 200) : "";
  if (!Number.isInteger(id) || id < 1 || !email) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const r = await requestFor(id, email);
  if (!r) return NextResponse.json({ error: "We could not find that request." }, { status: 404 });
  if (r.payment_status === "paid") return NextResponse.json({ error: "This request is already paid.", paid: true }, { status: 409 });
  const product = productOf(r.product);
  const order = await createOrder(r.id, r.years || 1);
  if (!order || !(await setOrder(r.id, orderRef(order.id)))) return NextResponse.json({ error: "The payment could not be started. Please try again in a moment." }, { status: 503 });
  const price = yearlyPrice(r.years || 1);
  return NextResponse.json({
    keyId: razorpayKeyId(),
    orderId: order.id,
    amount: order.amount,
    currency: "INR",
    name: "Bidcore",
    description: `${product?.name ?? "Software"} - yearly subscription (INR ${rupees(price.totalPaise)})`,
    prefill: { name: r.name, email: r.email },
  });
}
