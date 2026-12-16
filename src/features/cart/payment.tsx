"use client";
import { useState } from "react";
import { beginPayment, verifyCheckoutCallback } from "@/server/payments/actions";

declare global {
  interface Window {
    Razorpay?: new (options: object) => { open(): void };
  }
}

async function checkoutScript() {
  if (window.Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

export function Payment({ order }: { order: string }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  async function open() {
    setBusy(true);
    setStatus("Checking reservation…");
    try {
      await checkoutScript();
      const options = await beginPayment(order);
      if (!options || !window.Razorpay) throw new Error();
      setStatus("Waiting for payment confirmation.");
      new window.Razorpay({ ...options, name: "Sanjora Atelier",
        modal: { ondismiss() { setBusy(false); setStatus("Checkout closed. Check your order status before retrying."); } },
        async handler(result: unknown) {
          const valid = await verifyCheckoutCallback(order, result).catch(() => false);
          setStatus(valid ? "Payment being verified. This page refreshes automatically."
            : "Confirmation unavailable. Check the order status before retrying.");
        },
      }).open();
    } catch {
      setBusy(false);
      setStatus("Payment unavailable or still being prepared. Check your order status before retrying.");
    }
  }
  return <div>
    <button type="button" disabled={busy} onClick={open}>Pay with Razorpay (Test Mode)</button>
    <p role="status">{status}</p>
  </div>;
}
