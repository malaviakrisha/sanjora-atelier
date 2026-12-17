"use client";

import {useState} from "react";
import {usePathname} from "next/navigation";
import dynamic from "next/dynamic";
import {ShoppingBag} from "lucide-react";
import {Drawer, DrawerTrigger, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription,
  DrawerFooter, DrawerClose} from "@/components/lightswind/drawer";

const Preview = dynamic(() => import("./cart-preview"), {
  loading: () => <p role="status" className="p-5 font-sans text-sm">Checking your cart…</p>,
});

export function CartDrawer() {
  const path = usePathname();
  const [side, setSide] = useState<"right" | "bottom">("bottom");
  const link = <a href="/cart" aria-current={path === "/cart" ? "page" : undefined} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 font-sans text-sm underline-offset-4 hover:underline">
    <ShoppingBag aria-hidden="true" size={17}/>Cart
  </a>;
  // Do not mount a second view of a live cart or interrupt a checkout.
  if (path === "/cart" || path === "/checkout") return link;
  return <Drawer side={side} onOpenChange={open => {
    if (open) setSide(matchMedia("(min-width: 48rem)").matches ? "right" : "bottom");
  }}>
    <DrawerTrigger asChild>{link}</DrawerTrigger>
    <DrawerContent className="flex flex-col bg-[#fffaf3] text-[#522c36] [overflow-wrap:anywhere]">
      <DrawerHeader className="shrink-0 border-b border-current/15 pt-[max(1.25rem,env(safe-area-inset-top))]">
        <DrawerTitle className="font-serif text-3xl">Your cart</DrawerTitle>
        <DrawerDescription>Items are not reserved until checkout.</DrawerDescription>
      </DrawerHeader>
      <div tabIndex={0} role="region" aria-label="Cart items"
        className="min-h-24 flex-1 overflow-y-auto overscroll-contain font-sans text-sm focus-visible:outline-offset-[-3px]">
        <Preview/>
      </div>
      <DrawerFooter className="shrink-0 border-t border-current/15 font-sans text-sm">
        <a href="/cart" className="rounded-md bg-[#522c36] px-5 py-3 text-center font-medium text-white hover:bg-[#713d4b]">
          View full cart
        </a>
        <DrawerClose className="min-h-11 bg-transparent py-2 text-inherit hover:bg-black/5">Continue shopping</DrawerClose>
      </DrawerFooter>
    </DrawerContent>
  </Drawer>;
}
