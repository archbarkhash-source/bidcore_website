import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { YEARLY_PAISE, checkoutSignatureOk, orderRef, paidRef, rupees, webhookSignatureOk, yearlyPrice } from "../src/lib/razorpay-core";

const sig = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("hex");

test("the yearly price is plain INR 8,999 with nothing added", () => {
  assert.equal(YEARLY_PAISE, 899_900);
  assert.equal(yearlyPrice().totalPaise, 899_900);
  assert.equal(yearlyPrice(2).totalPaise, 1_799_800);
  assert.equal(rupees(899_900), "8,999.00");
});

test("a checkout signature is accepted only for that order, payment and secret", () => {
  const good = sig("sekret", "order_ABC123|pay_XYZ789");
  assert.equal(checkoutSignatureOk("order_ABC123", "pay_XYZ789", good, "sekret"), true);
  assert.equal(checkoutSignatureOk("order_ABC123", "pay_XYZ789", good.toUpperCase(), "sekret"), true);
  assert.equal(checkoutSignatureOk("order_ABC124", "pay_XYZ789", good, "sekret"), false); // another order
  assert.equal(checkoutSignatureOk("order_ABC123", "pay_XYZ780", good, "sekret"), false); // another payment
  assert.equal(checkoutSignatureOk("order_ABC123", "pay_XYZ789", good, "other"), false); // wrong secret
  assert.equal(checkoutSignatureOk("order_ABC123", "pay_XYZ789", "", "sekret"), false);
  assert.equal(checkoutSignatureOk("order_ABC123", "pay_XYZ789", good, ""), false); // keys not set up: nothing is accepted
});

test("a webhook is accepted only when its signature matches the exact body", () => {
  const body = '{"event":"payment.captured","payload":{}}';
  const good = sig("hook", body);
  assert.equal(webhookSignatureOk(body, good, "hook"), true);
  assert.equal(webhookSignatureOk(body + " ", good, "hook"), false);
  assert.equal(webhookSignatureOk(body, null, "hook"), false);
  assert.equal(webhookSignatureOk(body, good, ""), false);
});

test("the saved payment references", () => {
  assert.equal(orderRef("order_A1"), "order:order_A1");
  assert.equal(paidRef("pay_B2", "order_A1"), "paid:pay_B2:order_A1");
});
