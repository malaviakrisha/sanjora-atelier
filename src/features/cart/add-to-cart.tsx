"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { MAX_UNITS } from "@/lib/validation/checkout";
import { addToCart, lookupGuestCart } from "./actions";
import { readGuest, writeGuest } from "./guest";

const messages: Record<string, string> = {
  saved: "Added to your cart.", short: "No more units are available.", unavailable: "This piece is no longer available.",
  full: "Your cart is full.", limited: "Too many changes. Please wait a few minutes.",
  profile_required: "Save your name in My account before adding to your account cart.",
  error: "Unable to add right now. Please try again.",
};

// Availability is checked again on every add, for guests and signed-in buyers alike.
export function AddToCart({ id, available }: { id: string; available: number }) {
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const add = () => start(async () => {
    const result = await addToCart(id);
    if (result.status !== "signed_out") return setMessage(messages[result.status] ?? messages.error);
    const fresh = await lookupGuestCart([id]);
    const item = fresh?.[0];
    if (!item) return setMessage(messages.error);
    if (!item.sellable) return setMessage(messages.unavailable);
    const cart = readGuest();
    const current = cart.lines.find(l => l.id === id)?.quantity ?? 0;
    if (current + 1 > item.available || current + 1 > MAX_UNITS) return setMessage(messages.short);
    if (!current && cart.lines.length >= 50) return setMessage(messages.full);
    writeGuest([...cart.lines.filter(l => l.id !== id), { id, quantity: current + 1 }]);
    setMessage(messages.saved);
  });
  return <div className="space-y-2 font-sans">
    <button type="button" onClick={add} disabled={pending || available === 0}
      className="px-6 py-3 disabled:opacity-60">{available === 0 ? "Sold out" : pending ? "Adding…" : "Add to cart"}</button>
    <p role="status" className="min-h-5 text-sm">
      {message}{message === messages.saved && <> <Link className="underline underline-offset-4" href="/cart">View cart</Link></>}
    </p>
  </div>;
}
