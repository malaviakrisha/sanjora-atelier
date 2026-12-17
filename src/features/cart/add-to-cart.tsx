"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, LoaderCircle, ShoppingBag } from "lucide-react";
import { ToastProvider } from "@/components/lightswind/toast";
import { Toaster } from "@/components/lightswind/toaster";
import { useToast } from "@/components/lightswind/use-toast";
import { MAX_LINES, MAX_UNITS } from "@/lib/validation/checkout";
import { addToCart, lookupGuestCart } from "./actions";
import { readGuest, writeGuest } from "./guest";
import "./product-buy.css";

const messages: Record<string, string> = {
  saved: "Added to your cart.", short: "No more units are available.", unavailable: "This piece is no longer available.",
  full: "Your cart is full.", limited: "Too many changes. Please wait a few minutes.",
  profile_required: "Save your name in My account before adding to your account cart.",
  storage: "This browser couldn’t save your cart. Allow site storage and try again.",
  error: "Unable to add right now. Please try again.",
};

type AddProps = { id: string; available: number; price?: string };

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

function AddButton({ id, available, price }: AddProps) {
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const { toast, dismiss } = useToast();
  const [added, setAdded] = useState(false);
  const [docked, setDocked] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const adding = useRef(false);
  const addedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canDock = !!price && available > 0;

  useEffect(() => () => { if (addedTimer.current) clearTimeout(addedTimer.current); }, []);
  useEffect(() => {
    const slot = anchor.current;
    if (!canDock || !slot) return;
    let frame = 0;
    let header = 0;
    const check = () => {
      frame = 0;
      setDocked(slot.getBoundingClientRect().bottom <= header);
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(check); };
    const resize = () => {
      const root = getComputedStyle(document.documentElement);
      header = (parseFloat(root.getPropertyValue("--sj-notice-height")) || 32)
        + (parseFloat(root.getPropertyValue("--sj-header-height")) || 80);
      queue();
    };
    // The slot stays in the page when its single action docks. A scroll check
    // also catches jumps that move it from below to above without intersecting.
    resize();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", resize, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", resize);
    };
  }, [canDock]);

  const add = () => {
    if (adding.current || available === 0) return;
    adding.current = true;
    if (addedTimer.current) clearTimeout(addedTimer.current);
    dismiss();
    setAdded(false);
    setMessage("");
    start(async () => {
      const result = await saveItem(id).catch(() => "error");
      adding.current = false;
      const text = messages[result] ?? messages.error;
      setMessage(text);
      if (result === "saved") {
        setAdded(true);
        addedTimer.current = setTimeout(() => setAdded(false), 2000);
      }
      toast({ title: text, variant: result === "saved" ? "success" : "destructive" });
    });
  };
  const feedback = <p role="status" aria-atomic="true" className="sj-buy-message">
    {message === messages.saved ? <><span className="sr-only">{message} </span>
      <Link className="underline underline-offset-4" href="/cart">View cart</Link></> : message}
  </p>;
  return <div ref={anchor} className={price?"sj-buy-slot":"font-sans"} data-can-dock={canDock} data-docked={canDock&&docked}>
    <div className="sj-buy-shell">
      <div className="sj-buy-row">
        {price&&<p className="sj-buy-price"><strong>{price}</strong><small>Including GST</small></p>}
        <button className="sj-buy-button" data-added={added} type="button" onClick={add} disabled={pending || available === 0}>
          {pending ? <LoaderCircle className="sj-buy-spinner" aria-hidden="true" size={18}/> : added ?
            <Check aria-hidden="true" size={18}/> : !available ? null : <ShoppingBag aria-hidden="true" size={18}/>}
          {available === 0 ? "Sold out" : pending ? "Adding…" : added && price ? "Added" : "Add to cart"}
        </button>
      </div>
      {/* Only one live region announces the result. Toast remains visual. */}
      {feedback}
      {canDock&&<p className="sj-buy-message sj-buy-no-script">Enable JavaScript to add items to your cart.</p>}
    </div>
    <Toaster announce={false} className={price?"sj-buy-toaster":"top-10"} />
  </div>;
}
