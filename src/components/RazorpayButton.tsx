"use client";

import { useEffect, useRef } from "react";
import { RAZORPAY_BUTTON_ID } from "@/lib/subscription-price";

// Razorpay's hosted "Buy Licence" payment button (created in the Razorpay dashboard). It is the same snippet Razorpay gives: <form><script src=".../payment-button.js"
// data-payment_button_id="pl_..." async></script></form>. The id is a public identifier by design (it carries no secret and cannot charge anything by itself).
export default function RazorpayButton() {
  const host = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const form = host.current;
    if (!form || form.querySelector("script")) return;
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/payment-button.js";
    s.async = true;
    s.setAttribute("data-payment_button_id", RAZORPAY_BUTTON_ID);
    form.appendChild(s);
    return () => {
      form.innerHTML = "";
    };
  }, []);
  return <form ref={host} className="mt-5 flex justify-center" />;
}
