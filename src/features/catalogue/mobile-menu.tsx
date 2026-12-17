"use client";

import Link from "next/link";
import {Menu, Search} from "lucide-react";
import {Drawer, DrawerTrigger, DrawerContent, DrawerHeader, DrawerTitle,
  DrawerDescription, DrawerClose} from "@/components/lightswind/drawer";
import type {Group} from "@/server/store";

export function MobileMenu({groups, info}: {groups: Group[]; info: Record<string, string>}) {
  return <div className="atelier-mobile-menu">
    <Drawer side="left">
      <DrawerTrigger asChild>
        <Link prefetch={false} href="/shop" aria-label="Open menu" className="atelier-icon">
          <Menu aria-hidden="true" size={21} strokeWidth={1.5}/>
        </Link>
      </DrawerTrigger>
      <DrawerContent className="atelier-menu-panel max-w-[min(90vw,22rem)] rounded-r-2xl bg-atelier-paper text-atelier-ink">
        <DrawerHeader className="pt-[max(1.25rem,env(safe-area-inset-top))]">
          <DrawerTitle className="font-serif text-3xl">Shop</DrawerTitle>
          <DrawerDescription className="sr-only">Storefront navigation</DrawerDescription>
        </DrawerHeader>
        <div className="atelier-sheet-content">
          <form action="/shop" method="get" target="_self" role="search" aria-label="Menu search" className="atelier-sheet-search">
            <input type="search" name="q" required maxLength={80} placeholder="Search jewellery" aria-label="Search jewellery"/>
            <button type="submit" aria-label="Submit menu search" className="atelier-icon"><Search aria-hidden="true" size={18}/></button>
          </form>
          <nav aria-label="Shop menu">
            <ul>
              <li><DrawerClose asChild><Link prefetch={false} href="/shop">Shop all jewellery</Link></DrawerClose></li>
              {groups.map(g=><li key={g.kind+"/"+g.slug}><DrawerClose asChild>
                <Link prefetch={false} href={"/shop/"+g.kind+"/"+g.slug}>{g.name}</Link>
              </DrawerClose></li>)}
              <li><DrawerClose asChild><Link prefetch={false} href="/account">Account</Link></DrawerClose></li>
            </ul>
            <h3>Help</h3>
            <ul>{Object.entries(info).map(([key,label])=><li key={key}><DrawerClose asChild>
              <Link prefetch={false} href={"/shop/info/"+key}>{label}</Link>
            </DrawerClose></li>)}</ul>
          </nav>
        </div>
      </DrawerContent>
    </Drawer>
  </div>;
}
