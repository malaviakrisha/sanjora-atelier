"use client";

import {useId, useState, useSyncExternalStore} from "react";
import {usePathname} from "next/navigation";
import dynamic from "next/dynamic";
import {onGuestChange, readGuest} from "./guest";
import "./cart.css";
import { ArrowRight, ShoppingBag } from "lucide-react";
import {Drawer, DrawerTrigger, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription,
  DrawerFooter, DrawerClose} from "@/components/lightswind/drawer";

const Preview = dynamic(() => import("./cart-preview"), {
  loading: () => <p role="status" className="p-5 font-sans text-sm">Checking your cart…</p>,
});

const guestQuantity = () => readGuest().lines.reduce((sum, line) => sum + line.quantity, 0);
const unloaded = () => 0;

export function CartDrawer() {
  const path = usePathname();
  const [side, setSide] = useState<"right" | "bottom">("bottom");
  const [previewUnits, setPreviewUnits] = useState<number | null>(null);
  // Read already-present browser state only. Do not fetch an account cart
  // from the header or imply that local guest lines have been merged.
  const count = useSyncExternalStore(onGuestChange, guestQuantity, unloaded);
  const badge = useId();
  const link = <a href="/cart" aria-label="Cart" aria-current={path === "/cart" ? "page" : undefined}
    aria-describedby={count ? badge : undefined} className="atelier-icon" title="Cart">
    <ShoppingBag aria-hidden="true" size={19} strokeWidth={1.6}/>
    {!!count && <>
      <span key={count} className="atelier-cart-badge" aria-hidden="true">{count}</span>
      <span id={badge} className="sr-only">{count} {count===1?"item":"items"} saved on this device</span>
    </>}
  </a>;
  // Do not mount a second view of a live cart or interrupt a checkout.
  if (path === "/cart" || path === "/checkout") return link;
  return <Drawer side={side} onOpenChange={open => {
    if (open) {
      setPreviewUnits(null);
      setSide(matchMedia("(min-width: 48rem)").matches ? "right" : "bottom");
    }
  }}>
    <DrawerTrigger asChild>{link}</DrawerTrigger>
    <DrawerContent data-side={side} className="sj-cart-drawer">
      <span className="sj-cart-grab" aria-hidden="true"/>
      <DrawerHeader className="shrink-0 border-b border-atelier-hairline pt-[max(1.25rem,env(safe-area-inset-top))]">
        <DrawerTitle className="font-serif text-3xl">Your cart</DrawerTitle>
        {previewUnits!==null&&previewUnits>0&&<p className="sj-cart-count">{previewUnits} {previewUnits===1?"item":"items"}</p>}
        <DrawerDescription>Items are not reserved until checkout.</DrawerDescription>
      </DrawerHeader>
      <div tabIndex={0} role="region" aria-label="Cart items"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain font-sans text-sm focus-visible:outline-offset-[-3px]">
        <Preview onCount={setPreviewUnits}/>
      </div>
      <DrawerFooter className="shrink-0 border-t border-atelier-hairline bg-atelier-paper-2 font-sans text-sm">
        <a href="/cart" className="sj-cart-drawer-action">
          View full cart <ArrowRight size={17} aria-hidden="true"/>
        </a>
        <DrawerClose className="min-h-11 bg-transparent py-2 text-inherit hover:bg-atelier-sand">Continue shopping</DrawerClose>
      </DrawerFooter>
    </DrawerContent>
  </Drawer>;
}
