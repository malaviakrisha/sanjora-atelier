"use client";

import Link from "next/link";
import {SlidersHorizontal} from "lucide-react";
import {useEffect, useState, useSyncExternalStore, type ReactNode} from "react";
import {Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger} from "@/components/lightswind/drawer";
import styles from "./browse.module.css";

const subscribe = () => () => {};
const client = () => true;
const server = () => false;

export function FilterSheet({children, count, clearHref}: {children: ReactNode; count: number; clearHref: string}) {
  const hydrated=useSyncExternalStore(subscribe,client,server);
  const [open,setOpen]=useState(false);

  useEffect(()=>{
    if(!open) return;
    const desktop=matchMedia("(min-width: 68.8125rem)");
    const closeOnDesktop=()=>{if(desktop.matches) setOpen(false);};
    desktop.addEventListener("change",closeOnDesktop);
    return ()=>desktop.removeEventListener("change",closeOnDesktop);
  },[open]);

  const contents=<><SlidersHorizontal size={17} aria-hidden="true"/> Filters
    {count>0&&<span className={styles.count}>{count}</span>}</>;

  return <div className={styles.mobileFilters}>
    {hydrated
      ? <Drawer side="bottom" open={open} onOpenChange={setOpen}>
          <DrawerTrigger className={styles.filterTrigger}>{contents}</DrawerTrigger>
          <DrawerContent className={styles.sheet}>
            <span className={styles.grab} aria-hidden="true"/>
            <DrawerHeader className={styles.sheetHeader}>
              <DrawerTitle>Filters</DrawerTitle>
            </DrawerHeader>
            <div className={styles.sheetBody} onSubmit={()=>setOpen(false)}>
              {children}
              <Link prefetch={false} data-catalogue-page href={clearHref} className={styles.clear}
                onClick={()=>setOpen(false)}>Clear all</Link>
            </div>
          </DrawerContent>
        </Drawer>
      : <details className={styles.inlineFilters}>
          <summary className={styles.filterTrigger}>{contents}</summary>
          <div className={styles.fallbackBody}>
            {children}
            <Link href={clearHref} className={styles.clear}>Clear all</Link>
          </div>
        </details>}
  </div>;
}
