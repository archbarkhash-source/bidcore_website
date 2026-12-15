import "server-only";
import { yearlyPrice } from "@/lib/razorpay-core";

// Razorpay Orders API, called from the server only. Secrets come from the environment and are never sent to the browser (only the PUBLIC key id is):
//   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET.   Test keys (rzp_test_...) charge no real money.
// Without the keys the website behaves exactly as before: the visitor sends the request and the Bidcore team follows up.
export const razorpayConfigured = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
export const razorpayKeyId = () => process.env.RAZORPAY_KEY_ID ?? "";
export const razorpayKeySecret = () => process.env.RAZORPAY_KEY_SECRET ?? "";
export const razorpayWebhookSecret = () => process.env.RAZORPAY_WEBHOOK_SECRET ?? "";

/** An order for one request's yearly subscription. The amount is decided here, not by the browser. */
export async function createOrder(requestId: number, years = 1): Promise<{ id: string; amount: number } | null> {
  if (!razorpayConfigured()) return null;
  const { totalPaise } = yearlyPrice(years);
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Basic ${Buffer.from(`${razorpayKeyId()}:${razorpayKeySecret()}`).toString("base64")}` },
    body: JSON.stringify({ amount: totalPaise, currency: "INR", receipt: `sr-${requestId}`, notes: { request_id: String(requestId), plan: `yearly x${years}` } }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) return null;
  const j = (await res.json()) as { id?: string; amount?: number };
  return j.id && j.amount === totalPaise ? { id: j.id, amount: j.amount } : null;
}
