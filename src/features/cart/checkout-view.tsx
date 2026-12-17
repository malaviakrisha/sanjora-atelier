"use client";
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { money } from "@/lib/money";
import { Payment } from "./payment";
import type { Address, BasketLine, CartLine, Hold, Quote } from "@/lib/validation/checkout";
import { quoteCheckout, readCheckoutStatus, releaseCheckout, reserveCheckout } from "./actions";
import { lineProblem, useCart } from "./cart-view";

const issueText: Record<string, string> = {
  pricing_unavailable: "Checkout is not open yet. Tax rules are awaiting approval.",
  unserviceable: "We cannot deliver to this PIN code yet.",
  address_required: "Choose a delivery address.", billing_required: "Choose a billing address.",
  short: "Some items no longer have enough stock. Update your cart.",
  unavailable: "Some items are no longer available. Update your cart.",
  tax_unavailable: "A piece in your cart cannot be priced yet.",
};
const statusText: Record<string, string> = {
  quote_changed: "Prices or details changed. Review the updated total and confirm again.",
  blocked: "Your order cannot be reserved yet. See the notes above.",
  conflict: "This checkout changed in another step. Please confirm again.",
  paused: "Checkout is paused. Please try again later.", limited: "Too many attempts. Please wait a few minutes.",
  busy: "The shop is busy. Please confirm again.", payment_pending: "A payment for this order may be in progress.",
  profile_required: "Save your name in My account before checking out.", signed_out: "Please sign in again.",
  invalid: "That request was not accepted.", error: "Unable to continue. Please try again.",
};
const INTENT = "atelier.checkout.v1";
type Saved = { key: string; token: string; order?: string };

function saved(): Saved | null {
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(INTENT) ?? "null");
    return typeof raw === "object" && raw !== null && "key" in raw && "token" in raw
      && typeof raw.key === "string" && typeof raw.token === "string"
      ? { key: raw.key, token: raw.token, order: "order" in raw && typeof raw.order === "string" ? raw.order : undefined } : null;
  } catch { return null; }
}
function remember(value: Saved | null) {
  try { if (value) sessionStorage.setItem(INTENT, JSON.stringify(value)); else sessionStorage.removeItem(INTENT); }
  catch { /* Without storage a retry still replays within this page's state. */ }
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div className="flex justify-between gap-4"><dt>{label}</dt><dd className={strong ? "font-semibold" : ""}>{value}</dd></div>;
}

function Breakdown({ quote }: { quote: Quote }) {
  const cgst = quote.lines.reduce((s, l) => s + l.cgst, quote.delivery.cgst);
  const sgst = quote.lines.reduce((s, l) => s + l.sgst, quote.delivery.sgst);
  const igst = quote.lines.reduce((s, l) => s + l.igst, quote.delivery.igst);
  return <dl className="space-y-2 border-y border-current/20 py-4">
    {quote.lines.map(l => <Row key={l.id} label={l.name + " × " + l.quantity} value={money(l.gross)}/>)}
    <Row label="Delivery" value={quote.shipping ? money(quote.shipping) : "Free"}/>
    {quote.rounding !== 0 && <Row label="Rounding" value={(quote.rounding > 0 ? "+" : "−") + money(Math.abs(quote.rounding))}/>}
    <Row label="Total payable" value={money(quote.total)} strong/>
    <div className="pt-2 text-xs">
      <p>Prices include GST of {money(quote.tax)}.</p>
      {quote.supply === "intra" && <p>CGST {money(cgst)} · SGST {money(sgst)}</p>}
      {quote.supply === "inter" && <p>IGST {money(igst)}</p>}
    </div>
  </dl>;
}

function remaining(expiresAt: string | null, now: number) {
  if (!expiresAt) return 0;
  return Math.max(0, Math.floor((Date.parse(expiresAt) - now) / 1000));
}

export function CheckoutView({ addresses, initial, payments }: { addresses: Address[]; initial: CartLine[]; payments: boolean }) {
  const { lines } = useCart(true, initial);
  const [shippingId, setShipping] = useState(addresses[0]?.id ?? null);
  const [billingId, setBilling] = useState<string | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [message, setMessage] = useState("");
  const [hold, setHold] = useState<Hold | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [pending, start] = useTransition();
  const basket: BasketLine[] = useMemo(() => lines.map(l => ({ id: l.id, quantity: l.quantity })), [lines]);
  const cartBlocked = !lines.length || lines.some(l => lineProblem(l));

  useEffect(() => {
    if (!basket.length || !shippingId || hold) return;
    let live = true;
    void quoteCheckout(basket, shippingId, billingId).then(result => {
      if (!live) return;
      if ("quote" in result && result.quote) setQuote(result.quote);
      else setMessage(statusText[result.status] ?? statusText.error);
    });
    return () => { live = false; };
  }, [basket, shippingId, billingId, hold]);

  // Restore the backend outcome even if capture arrived after the reservation expired.
  useEffect(() => {
    const order = saved()?.order;
    if (order) void readCheckoutStatus(order).then(r => {
      if (r.hold) setHold(r.hold);
    });
  }, []);

  useEffect(() => {
    if (!hold) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(() => void readCheckoutStatus(hold.order).then(r => { if (r.hold) setHold(r.hold); }), 30000);
    return () => { clearInterval(timer); clearInterval(poll); };
  }, [hold]);

  const seconds = hold?.hold === "held" ? remaining(hold.expiresAt, now) : 0;
  useEffect(() => {
    if (hold?.hold === "held" && seconds === 0) void readCheckoutStatus(hold.order).then(r => { if (r.hold) setHold(r.hold); });
  }, [hold, seconds]);

  const reserve = () => start(async () => {
    if (!quote || !shippingId) return;
    // One persistent key per confirmed quote in this tab. Retries replay the same order.
    const previous = saved();
    const key = previous && previous.token === quote.token && !previous.order ? previous.key : crypto.randomUUID();
    remember({ key, token: quote.token });
    const result = await reserveCheckout(key, basket, shippingId, billingId, quote.token);
    if (result.hold) {
      remember({ key, token: quote.token, order: result.hold.order });
      setHold(result.hold);
      setMessage("");
      return;
    }
    if (result.quote) setQuote(result.quote);
    if (result.status === "conflict") remember(null);
    setMessage(statusText[result.status] ?? statusText.error);
  });

  const cancel = () => start(async () => {
    if (!hold) return;
    const result = await releaseCheckout(hold.order);
    if (result.hold) setHold(result.hold);
    if (result.status === "payment_in_progress") setMessage(statusText.payment_pending);
  });

  const restart = () => { remember(null); setHold(null); setQuote(null); setMessage(""); };

  if (hold) {
    const live = hold.state === "awaiting_payment" && hold.hold === "held";
    return <section aria-labelledby="hold-title" className="space-y-4 font-sans">
      <h1 id="hold-title" className="font-serif text-4xl">{live ? "Your items are reserved"
        : hold.state === "confirmed" ? "Order confirmed" : hold.state === "payment_review" ? "Payment under review" : "Reservation ended"}</h1>
      <p>Order reference <span className="font-mono">{hold.order.slice(0, 8)}</span> · Total {money(hold.total)}</p>
      <Link className="block underline" href={"/account/orders/"+hold.order}>Order details and cancellation</Link>
      {live ? <>
        <p role="timer" aria-live="off">Reserved for {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} more.</p>
        {payments ? <Payment order={hold.order}/> : <p>Test payments are unavailable. Your reservation expires automatically.</p>}
        <button type="button" disabled={pending} onClick={cancel}
          className="border border-current/30 bg-transparent text-inherit hover:bg-black/5">Cancel checkout</button>
      </> : <>
        <p role="status">{hold.state === "cancelled" ? "You cancelled this checkout." : hold.state === "expired"
          ? "Your reservation expired. If debited, wait for confirmation before retrying."
          : hold.state === "confirmed" ? "Payment received." : "Please wait for a payment update before trying again."}</p>
        <button type="button" onClick={restart}>Start a new checkout</button>
      </>}
      <p role="status" className="min-h-5 text-sm">{message}</p>
    </section>;
  }

  return <section aria-labelledby="checkout-title" className="grid gap-8 font-sans md:grid-cols-2">
    <h1 id="checkout-title" className="font-serif text-4xl md:col-span-2">Checkout</h1>
    <div className="space-y-6">
      {!addresses.length ? <p>Add a delivery address to continue. <Link className="underline underline-offset-4" href="/account/addresses">Manage addresses</Link></p> : <>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-lg">Deliver to</legend>
          {addresses.map(a => <label key={a.id} className="flex cursor-pointer gap-3 rounded-md border border-current/20 p-3">
            <input type="radio" name="shipping" className="mt-1 inline-block w-auto" checked={shippingId === a.id}
              onChange={() => { setShipping(a.id); setQuote(null); }}/>
            <span>{a.recipient}<br/>{[a.line1, a.line2, a.city, a.state_code + " " + a.pin].filter(Boolean).join(", ")}</span>
          </label>)}
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-lg">Billing address</legend>
          <label className="flex gap-3"><input type="checkbox" className="mt-0 inline-block w-auto" checked={billingId === null}
            onChange={e => { setBilling(e.target.checked ? null : addresses[0].id); setQuote(null); }}/>Same as delivery address</label>
          {billingId !== null && <select aria-label="Billing address" value={billingId}
            onChange={e => { setBilling(e.target.value); setQuote(null); }}
            className="block w-full rounded-md border border-[#af9389] bg-white p-3">
            {addresses.map(a => <option key={a.id} value={a.id}>{a.recipient}, {a.city} {a.pin}</option>)}
          </select>}
        </fieldset>
        <Link className="inline-block text-sm underline underline-offset-4" href="/account/addresses">Add or edit addresses</Link>
      </>}
    </div>
    <div className="space-y-4">
      <h2 className="font-serif text-2xl">Order summary</h2>
      {cartBlocked && <p>Your cart needs attention. <Link className="underline underline-offset-4" href="/cart">Review cart</Link></p>}
      {quote ? <Breakdown quote={quote}/> : !cartBlocked && shippingId && <p aria-live="polite">Calculating…</p>}
      {quote?.issues.map((i, n) => <p key={n} className="font-semibold text-[#8a1f2d]">{issueText[i.code] ?? statusText.error}</p>)}
      <p role="status" className="min-h-5 text-sm">{message}</p>
      <button type="button" onClick={reserve} disabled={pending || !quote || !!quote.issues.length || cartBlocked}>
        {pending ? "Reserving…" : "Reserve items for 15 minutes"}</button>
      <p className="text-xs">Reserving holds every item in your order together for 15 minutes. Card, UPI or bank
        details are never collected on this site.</p>
    </div>
  </section>;
}
