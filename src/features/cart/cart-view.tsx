"use client";
import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { money } from "@/lib/money";
import type { CartLine } from "@/lib/validation/checkout";
import { lookupGuestCart, mergeGuestCart, readCart, updateCart } from "./actions";
import { clearGuest, onGuestChange, readGuest, writeGuest } from "./guest";

export const cartMessages: Record<string, string> = {
  short: "Only the available quantity can be added.", unavailable: "This piece is no longer available.",
  full: "Your cart is full.", limited: "Too many changes. Please wait a few minutes.",
  profile_required: "Save your name in My account to use your account cart.",
  too_large: "Some quantities are too large to combine. Please adjust your cart.",
  conflict: "Your saved cart changed. Please review it.", invalid: "That change was not accepted.",
  error: "Unable to update your cart. Please try again.", signed_out: "Please sign in again.",
};

// Signed-in carts live in the account. On first load any guest cart merges once under its key
// and is cleared only after the server confirms a durable result. Visible stock refreshes
// at least every 60 seconds and when the tab becomes visible again.
export function useCart(signedIn: boolean, initial: CartLine[]) {
  const [lines, setLines] = useState(initial);
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    if (signedIn) {
      const result = await readCart();
      if (result.status === "ok") setLines(result.lines);
      return;
    }
    const guest = readGuest();
    if (!guest.lines.length) return setLines([]);
    const found = await lookupGuestCart(guest.lines.map(l => l.id));
    if (!found) return setMessage(cartMessages.error);
    // Unknown listings stay visible as unavailable until the shopper removes them.
    setLines(guest.lines.map(l => ({ ...(found.find(f => f.id === l.id) ?? {
      id: l.id, slug: "", name: "Unavailable item", price: 0, material: "", size: null, sellable: false, available: 0,
    }), quantity: l.quantity })));
  }, [signedIn]);

  useEffect(() => {
    let live = true;
    (async () => {
      const guest = readGuest();
      if (signedIn && guest.lines.length) {
        const result = await mergeGuestCart(guest.mergeKey, guest.lines);
        if (!live) return;
        if (result.status === "merged" || result.status === "replayed") {
          clearGuest(guest.mergeKey);
          setLines(result.lines);
          setMessage(result.unknown ? result.unknown + " saved item(s) are no longer sold and were not added."
            : "Items from this browser were added to your cart.");
        } else setMessage(cartMessages[result.status] ?? cartMessages.error);
      } else if (!signedIn) await refresh();
    })();
    const tick = () => { if (!document.hidden) void refresh(); };
    const timer = setInterval(tick, 45000);
    document.addEventListener("visibilitychange", tick);
    const stop = signedIn ? () => {} : onGuestChange(() => void refresh());
    return () => { live = false; clearInterval(timer); document.removeEventListener("visibilitychange", tick); stop(); };
  }, [signedIn, refresh]);

  const change = useCallback(async (line: CartLine, quantity: number) => {
    setMessage("");
    if (signedIn) {
      const result = await updateCart(line.id, quantity);
      if (result.status === "signed_out" || result.status === "invalid") return setMessage(cartMessages[result.status]);
      if (result.lines) setLines(result.lines);
      if (result.status !== "saved") setMessage(cartMessages[result.status] ?? cartMessages.error);
      return;
    }
    if (quantity > line.quantity) {
      const fresh = (await lookupGuestCart([line.id]))?.[0];
      if (!fresh?.sellable) return setMessage(cartMessages.unavailable);
      if (quantity > fresh.available) return setMessage(cartMessages.short);
    }
    writeGuest(readGuest().lines.map(l => l.id === line.id ? { ...l, quantity } : l).filter(l => l.quantity > 0));
  }, [signedIn]);

  return { lines, message, change };
}

export function lineProblem(line: CartLine) {
  if (!line.sellable) return "No longer available. Please remove it.";
  if (line.available === 0) return "Sold out. Please remove it.";
  if (line.quantity > line.available) return "Only " + line.available + " left. Please reduce the quantity.";
  return null;
}

export function CartView({ signedIn, initial }: { signedIn: boolean; initial: CartLine[] }) {
  const { lines, message, change } = useCart(signedIn, initial);
  const [pending, start] = useTransition();
  const subtotal = lines.reduce((sum, l) => sum + (l.sellable ? l.price * l.quantity : 0), 0);
  const blocked = lines.some(l => lineProblem(l));
  const control = "rounded-md border border-current/30 bg-transparent px-3 py-2 text-inherit hover:bg-black/5";

  return <section aria-labelledby="cart-title" className="space-y-6 font-sans">
    <h1 id="cart-title" className="font-serif text-4xl">Your cart</h1>
    <p role="status" className="min-h-5 text-sm">{message}</p>
    {!lines.length ? <p>Your cart is empty. <Link className="underline underline-offset-4" href="/shop">Browse jewellery</Link></p> : <>
      <ul className="divide-y divide-current/20 border-y border-current/20">
        {lines.map(line => {
          const problem = lineProblem(line);
          return <li key={line.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="min-w-0 space-y-1">
              {line.slug ? <Link className="font-serif text-xl underline-offset-4 hover:underline" href={"/shop/product/" + line.slug}>{line.name}</Link>
                : <span className="font-serif text-xl">{line.name}</span>}
              <p className="text-sm">{[line.material, line.size].filter(Boolean).join(" · ")}</p>
              {line.sellable && <p className="text-sm">{money(line.price)} each</p>}
              {problem && <p className="text-sm font-semibold text-[#8a1f2d]">{problem}</p>}
            </div>
            <div className="flex items-center gap-2" role="group" aria-label={"Quantity of " + line.name}>
              <button type="button" className={control} disabled={pending} aria-label={"Decrease " + line.name}
                onClick={() => start(() => change(line, line.quantity - 1))}>−</button>
              <span className="min-w-8 text-center" aria-live="polite">{line.quantity}</span>
              <button type="button" className={control} disabled={pending || !line.sellable || line.quantity >= line.available}
                aria-label={"Increase " + line.name} onClick={() => start(() => change(line, line.quantity + 1))}>+</button>
              <button type="button" className={control + " ml-2"} disabled={pending}
                onClick={() => start(() => change(line, 0))}>Remove</button>
            </div>
          </li>;
        })}
      </ul>
      <div className="space-y-2">
        <p className="flex justify-between text-lg"><span>Subtotal including GST</span><strong>{money(subtotal)}</strong></p>
        <p className="text-sm">Delivery is ₹50 below ₹500 and free from ₹500. The final total, GST breakdown and
          rounding are confirmed at checkout. Items in your cart are not reserved.</p>
      </div>
      {blocked ? <p className="text-sm font-semibold">Resolve the items marked above to continue.</p>
        : signedIn ? <Link className="inline-block rounded-md bg-[#522c36] px-5 py-3 text-white hover:bg-[#713d4b]" href="/checkout">Continue to checkout</Link>
        : <p><Link className="inline-block rounded-md bg-[#522c36] px-5 py-3 text-white hover:bg-[#713d4b]" href="/auth/signin">Sign in to check out</Link>
          <span className="mt-2 block text-sm">This cart is saved in this browser and joins your account cart after you sign in and return here.</span></p>}
    </>}
  </section>;
}
