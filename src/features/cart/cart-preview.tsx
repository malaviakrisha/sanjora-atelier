"use client";

import {useEffect, useState} from "react";
import Link from "next/link";
import {DrawerClose} from "@/components/lightswind/drawer";
import {ShoppingBag} from "lucide-react";
import {money} from "@/lib/money";
import type {CartLine} from "@/lib/validation/checkout";
import {lookupGuestCart, readCart} from "./actions";
import {onGuestChange, readGuest} from "./guest";
import {CartThumbnail, lineProblem} from "./cart-view";

type Preview = {lines: CartLine[]; awaitingMerge: boolean} | "error" | "loading";

// Looking in the drawer must not merge a guest basket, change quantities or create
// a hold. The existing full cart remains responsible for merging and editing.
async function snapshot(): Promise<Preview> {
  const account = await readCart();
  const guest = readGuest();
  if (account.status === "ok") return {lines: account.lines, awaitingMerge: guest.lines.length > 0};
  if (account.status !== "signed_out") return "error";
  if (!guest.lines.length) return {lines: [], awaitingMerge: false};
  const found = await lookupGuestCart(guest.lines.map(line => line.id));
  if (!found) return "error";
  const lines = guest.lines.map(({id, quantity}) => ({
    ...(found.find(line => line.id === id) ?? {
      id, name:"Unavailable item", slug:"", price:0, material:"", size:null, available:0, sellable:false,
    }), quantity,
  }));
  return {lines, awaitingMerge: false};
}

export default function CartPreview({onCount}: {onCount: (quantity: number|null)=>void}) {
  const [result, setResult] = useState<Preview>("loading");
  useEffect(() => {
    let version = 0;
    const refresh = () => {
      const current = ++version;
      if (document.hidden) { setResult("loading"); return; }
      snapshot().catch(() => "error" as const).then(data => {
        if (current === version) setResult(data);
      });
    };
    refresh();
    const interval = setInterval(refresh, 45000);
    const stop = onGuestChange(refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      ++version;
      clearInterval(interval);
      stop();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  useEffect(() => {
    onCount(typeof result==="object"&&!result.awaitingMerge ?
      result.lines.reduce((sum,line)=>sum+line.quantity,0):null);
  }, [onCount,result]);

  if (result === "loading") return <p role="status" className="p-5">Checking your cart…</p>;
  if (result === "error") return <p role="alert" className="p-5">The preview is unavailable. Open the full cart to try again.</p>;
  if (result.awaitingMerge) return <p role="status" className="p-5">You have items saved on this device. Open the full cart to combine them with your account cart.</p>;
  const {lines} = result;
  if (!lines.length) return <p className="space-y-2 p-6 text-center" role="status">
    <ShoppingBag aria-hidden="true" className="mx-auto mb-4" size={30} strokeWidth={1.3}/>
    <span className="block font-serif text-2xl">Your cart is empty.</span>
    <DrawerClose asChild><Link prefetch={false} href="/shop" className="inline-flex min-h-11 items-center underline underline-offset-4">Browse jewellery</Link></DrawerClose>
  </p>;
  const subtotal = lines.reduce((sum, line) => sum + (line.sellable ? line.quantity * line.price : 0), 0);
  return <div className="px-5">
    <ul className="divide-y divide-current/15">
      {lines.map(line => {
        const issue = lineProblem(line);
        return <li key={line.id} className="flex items-start gap-3 py-4">
          <div className="sj-cart-drawer-thumb"><CartThumbnail line={line}/></div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-serif text-xl leading-tight">{line.name}</p>
            <p>{[line.material, line.size].filter(Boolean).join(" · ")}</p>
            <div className="flex flex-wrap justify-between gap-1 tabular-nums">
              <span>Qty {line.quantity}{line.sellable && " × " + money(line.price)}</span>
              {line.sellable && <strong>{money(line.price * line.quantity)}</strong>}
            </div>
            {issue && <p className="font-medium text-[#8a1f2d]">{issue}</p>}
          </div>
        </li>;
      })}
    </ul>
    <p className="flex flex-wrap justify-between gap-2 border-t border-atelier-hairline py-4" aria-live="polite">
      <span>Subtotal including GST</span><strong className="font-serif text-2xl leading-none tabular-nums">{money(subtotal)}</strong>
    </p>
  </div>;
}
