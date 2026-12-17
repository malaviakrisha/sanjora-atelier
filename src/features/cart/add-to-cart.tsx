"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { ToastProvider } from "@/components/lightswind/toast";
import { Toaster } from "@/components/lightswind/toaster";
import { useToast } from "@/components/lightswind/use-toast";
import { MAX_LINES, MAX_UNITS } from "@/lib/validation/checkout";
import { addToCart, lookupGuestCart } from "./actions";
import { readGuest, writeGuest } from "./guest";

const messages: Record<string, string> = {
  saved: "Added to your cart.", short: "No more units are available.", unavailable: "This piece is no longer available.",
  full: "Your cart is full.", limited: "Too many changes. Please wait a few minutes.",
  profile_required: "Save your name in My account before adding to your account cart.",
  storage: "This browser couldn’t save your cart. Allow site storage and try again.",
  error: "Unable to add right now. Please try again.",
};

type AddProps = { id: string; available: number };

export function AddToCart(props: AddProps) {
  // Scope feedback to this listing, not the entire app or the next product.
  return <ToastProvider key={props.id} limit={1}><AddButton {...props} /></ToastProvider>;
}

// Availability is checked again on every add, for guests and signed-in buyers alike.
async function saveItem(id: string) {
  const result = await addToCart(id);
  if (result.status !== "signed_out") return result.status;
  const item = (await lookupGuestCart([id]))?.[0];
  if (!item) return "error";
  if (!item.sellable) return "unavailable";
  const cart = readGuest();
  const current = cart.lines.find(l => l.id === id)?.quantity ?? 0;
  if (current + 1 > item.available || current + 1 > MAX_UNITS) return "short";
  if (!current && cart.lines.length >= MAX_LINES) return "full";
  return writeGuest([...cart.lines.filter(l => l.id !== id), { id, quantity: current + 1 }]) ? "saved" : "storage";
}

function AddButton({ id, available }: AddProps) {
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const { toast, dismiss } = useToast();

  const add = () => {
    dismiss();
    setMessage("");
    start(async () => {
      const result = await saveItem(id).catch(() => "error");
      const text = messages[result] ?? messages.error;
      setMessage(text);
      toast({ title: text, variant: result === "saved" ? "success" : "destructive" });
    });
  };
  return <div className="space-y-2 font-sans">
    <button type="button" onClick={add} disabled={pending || available === 0}
      className="px-6 py-3 disabled:opacity-60">{available === 0 ? "Sold out" : pending ? "Adding…" : "Add to cart"}</button>
    {/* One persistent live region, even after dismissal. Never announce the same toast twice. */}
    <p role="status" aria-atomic="true" className="min-h-5 text-sm">
      {message === messages.saved ? <><span className="sr-only">{message} </span>
        <Link className="underline underline-offset-4" href="/cart">View cart</Link></> : message}
    </p>
    <Toaster announce={false} className="top-10" />
  </div>;
}
