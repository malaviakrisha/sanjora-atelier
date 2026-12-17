"use client";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { slug } from "@/lib/validation/discovery";
import "./cart.css";
import { useCallback, useEffect, useState, useTransition } from "react";
import { money } from "@/lib/money";
import { MAX_UNITS, type CartLine } from "@/lib/validation/checkout";
import { lookupGuestCart, mergeGuestCart, readCart, updateCart } from "./actions";
import { clearGuest, onGuestChange, readGuest, writeGuest } from "./guest";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/lightswind/dialog";
import { Stepper } from "@/components/lightswind/stepper";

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
  // The server cannot know a guest basket. Don't flash an empty state while reading it.
  const [guestReady, setGuestReady] = useState(signedIn);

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
      } else if (!signedIn) {
        try { await refresh(); }
        catch { if (live) setMessage(cartMessages.error); }
        finally { if (live) setGuestReady(true); }
      }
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
    const saved = writeGuest(readGuest().lines.map(l => l.id === line.id ? { ...l, quantity } : l).filter(l => l.quantity > 0));
    if (!saved) setMessage(cartMessages.error);
  }, [signedIn]);

  return { lines, message, change, guestReady };
}

export function lineProblem(line: CartLine) {
  if (!line.sellable) return "No longer available. Please remove it.";
  if (line.available === 0) return "Sold out. Please remove it.";
  if (line.quantity > line.available) return "Only " + line.available + " left. Please reduce the quantity.";
  return null;
}

export function CartThumbnail({line}: {line: CartLine}) {
  const [failed, setFailed] = useState(false);
  if (failed || !line.sellable || !slug(line.slug)) return <div className="grid size-14 place-items-center rounded-lg bg-atelier-blush">
    <ShoppingBag aria-hidden="true" size={21}/>
  </div>;
  return <Image unoptimized alt="" width={56} height={56} className="size-14 rounded-lg bg-atelier-blush object-contain"
    src={"/shop/photo/"+line.slug} onError={() => setFailed(true)}/>;
}

export function CartView({ signedIn, initial }: { signedIn: boolean; initial: CartLine[] }) {
  const { lines, message, change, guestReady } = useCart(signedIn, initial);
  const [pending, start] = useTransition();
  const [removeId, setRemoveId] = useState<string | null>(null);
  // Reflect stock refreshes instead of holding a stale copy of the selected line.
  const selected = lines.find(line => line.id === removeId);
  // If another tab removed it, re-adding the same item must not reopen the dialog.
  if (removeId && !selected) setRemoveId(null);
  const subtotal = lines.reduce((sum, l) => sum + (l.sellable ? l.price * l.quantity : 0), 0);
  const blocked = lines.some(l => lineProblem(l));
  const control = "rounded-lg border border-current/30 bg-transparent px-3 py-2 text-inherit hover:bg-atelier-sand";

  return <section aria-labelledby="cart-title" className="atelier-cart font-sans">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4">
      <h1 id="cart-title" tabIndex={-1} className="font-serif text-4xl tracking-tight sm:text-5xl">Your cart</h1>
      {!!lines.length && <Link className="inline-flex min-h-11 items-center text-sm underline underline-offset-4" href="/shop">Continue shopping</Link>}
    </div>
    <p role="status" className="mb-5 text-sm font-medium empty:mb-0">{message}</p>
    {!guestReady ? <>
      <p role="status" className="cart-loading text-sm">Checking your cart…</p>
      <noscript>Enable JavaScript to load items saved in this browser. <Link href="/shop" className="underline">Browse jewellery</Link></noscript>
    </> : !lines.length ? <div className="flex flex-col items-center gap-5 border-y border-current/20 py-14 text-center">
      <ShoppingBag aria-hidden="true" size={36} strokeWidth={1.2}/>
      <p className="font-serif text-2xl">{message ? "Your cart couldn’t be loaded." : "Your cart is empty."}</p>
      {message ? <a href="/cart" className="cart-action">Retry</a> :
        <Link href="/shop" className="cart-action">Browse jewellery <ArrowRight aria-hidden="true" size={17}/></Link>}
    </div> : <div className="cart-layout">
      <ul className="min-w-0 divide-y divide-current/20 border-y border-current/20">
        {lines.map(line => {
          const problem = lineProblem(line);
          return <li key={line.id} className="cart-line">
            <div className="cart-photo"><CartThumbnail line={line}/></div>
            <div className="min-w-0 space-y-1">
              {line.slug ? <Link className="font-serif text-2xl leading-tight underline-offset-4 hover:underline" href={"/shop/product/" + line.slug}>{line.name}</Link>
                : <span className="font-serif text-2xl leading-tight">{line.name}</span>}
              <p className="text-sm">{[line.material, line.size].filter(Boolean).join(" · ")}</p>
              {line.sellable && <p className="text-sm font-medium tabular-nums">{money(line.price)} each</p>}
              {problem && <p className="text-sm font-semibold text-[#8a1f2d]">{problem}</p>}
            </div>
            <div className="cart-adjust">
              <Stepper value={line.quantity} min={0} max={line.sellable ? Math.min(MAX_UNITS, line.available) : 0}
                disabled={pending} label={"Quantity of " + line.name}
                decrementLabel={"Decrease " + line.name} incrementLabel={"Increase " + line.name}
                onChange={quantity => quantity === 0 ? setRemoveId(line.id) : start(() => change(line, quantity))} />
              <button type="button" className="min-h-11 bg-transparent px-2 text-sm text-inherit underline underline-offset-4 hover:bg-atelier-sand" disabled={pending}
                aria-label={"Remove " + line.name} aria-haspopup="dialog"
                onClick={() => setRemoveId(line.id)}>Remove</button>
            </div>
          </li>;
        })}
      </ul>
      <section className="cart-summary" aria-labelledby="cart-review">
        <h2 id="cart-review" className="font-serif text-2xl">Order summary</h2>
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-current/20 pb-3">
          <span>Subtotal including GST</span>
          <strong key={subtotal} className="cart-amount text-xl tabular-nums">{money(subtotal)}</strong>
        </p>
        <p>Delivery is ₹50 below ₹500 and free from ₹500.</p>
        <p>The final total, GST breakdown and rounding are confirmed at checkout. Items in your cart are not reserved.</p>
        {blocked ? <p className="font-semibold text-[#8a1f2d]">Resolve the items marked above to continue.</p>
          : signedIn ? <a className="cart-action" href="/checkout">Continue to checkout <ArrowRight aria-hidden="true" size={17}/></a>
          : <>
            <Link className="cart-action" href="/auth/signin">Sign in to check out <ArrowRight aria-hidden="true" size={17}/></Link>
            <p>This cart is saved in this browser and joins your account cart after you sign in and return here.</p>
          </>}
      </section>
    </div>}
    <Dialog open={!!selected} onOpenChange={open => { if (!open) setRemoveId(null); }}>
      {selected && <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove from cart?</DialogTitle>
          <DialogDescription>
            {selected.quantity > 1 ? "All " + selected.quantity + " units of " : ""}
            <strong>{selected.name}</strong> will be removed from your cart.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose className={control + " min-h-12"}>Keep item</DialogClose>
          <DialogClose disabled={pending} className="min-h-12" onClick={() => {
            start(() => change(selected, 0));
            // The original trigger can disappear after a confirmed removal.
            requestAnimationFrame(() => document.getElementById("cart-title")?.focus());
          }}>Remove item</DialogClose>
        </DialogFooter>
      </DialogContent>}
    </Dialog>
  </section>;
}
