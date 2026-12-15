import { createHmac, timingSafeEqual } from "node:crypto";

// Razorpay rules that need no network and no database: the yearly price, and the two signature checks. The price lives here, in ONE place, and the server (never the browser)
// decides the amount of every order.
export { YEARLY_PAISE, yearlyPrice, rupees, type Price } from "@/lib/subscription-price";

const hmac = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("hex");
const same = (a: string, b: string) => {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
};

/** The browser's answer after a payment: razorpay_signature = HMAC-SHA256(order_id + "|" + payment_id, key secret). */
export function checkoutSignatureOk(orderId: string, paymentId: string, signature: string, keySecret: string): boolean {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  return same(hmac(keySecret, `${orderId}|${paymentId}`), signature.trim().toLowerCase());
}

/** A webhook call: X-Razorpay-Signature = HMAC-SHA256(raw request body, webhook secret). The body must be the exact text received. */
export function webhookSignatureOk(rawBody: string, signature: string | null, webhookSecret: string): boolean {
  if (!signature || !webhookSecret) return false;
  return same(hmac(webhookSecret, rawBody), signature.trim().toLowerCase());
}

/** What is saved in software_requests.payment_ref: "order:<id>" while the customer is paying, "paid:<payment id>:<order id>" once the payment is confirmed. */
export const orderRef = (orderId: string) => `order:${orderId}`;
export const paidRef = (paymentId: string, orderId: string) => `paid:${paymentId}:${orderId}`;
export const ID_PATTERN = /^[A-Za-z0-9_]{6,60}$/; // order_XXXX / pay_XXXX
