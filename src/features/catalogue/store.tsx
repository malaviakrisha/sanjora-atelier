import Image from "next/image";
import Link from "next/link";
import type {ReactNode} from "react";
import type {Card,Group} from "@/server/store";
import {ExpandableSearchBar} from "@/components/lightswind/expandable-search-bar";
import {TopStickyBar} from "@/components/lightswind/top-sticky-bar";
import {Navigation} from "./navigation";
import {Refresh} from "./refresh";
import {CataloguePending} from "./pending";
import {CatalogueLoading} from "./loading";
import {cardGridClass} from "./grid";

export function Frame({children,modern=false,groups}:{children:ReactNode;modern?:boolean;groups?:Group[]}){
  return <div className={modern?"min-h-screen bg-[#f2f5f6] font-sans text-[#193744]":"min-h-screen bg-[#fffaf3] text-[#522c36]"}>
    <a href="#main" className="sr-only focus:not-sr-only">Skip to catalogue</a>
    <p className="bg-[#302528] py-2 text-center font-sans text-xs tracking-wide text-white">Local preview · Sample products only</p>
    {/* Keeps the preview warning in view after the in-flow notice and header scroll away. */}
    <TopStickyBar showOnScroll scrollThreshold={160} duplicate
      className="bg-[#302528] py-2 font-sans text-xs tracking-wide">Local preview · Sample products only</TopStickyBar>
    <CataloguePending fallback={<CatalogueLoading/>} header={
    <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 border-b border-current/20 px-5 py-4">
      <Link href="/" className="text-2xl tracking-tight">Sanjora Atelier</Link>
      <ExpandableSearchBar action="/shop" placeholder="Search jewellery" className="font-sans"/>
      <Navigation groups={groups} info={info}/>
    </header>
    } footer={
    <footer className="mx-auto flex max-w-6xl flex-wrap gap-x-5 border-t border-current/20 px-5 py-7 font-sans text-sm">
      {Object.entries(info).map(([key,label])=><Link key={key} className="py-3 underline underline-offset-4" href={"/shop/info/"+key}>{label}</Link>)}
    </footer>
    }>{children}</CataloguePending>
  </div>;
}

export const info:Record<string,string>={about:"About",contact:"Contact and grievances",shipping:"Shipping",
  returns:"Cancellations and refunds",terms:"Terms",privacy:"Privacy",care:"Jewellery care"};

export function money(paise:number){
  return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:paise%100?2:0}).format(paise/100);
}

export function Stock({count}:{count:number}){
  return <span role="status" className="font-sans text-sm">{count===0?"Sold out":"Only "+count+" left"}</span>;
}

export function Photo({item,priority=false}:{item:Card;priority?:boolean}){
  return <Image unoptimized loading={priority?"eager":"lazy"} src={"/shop/photo/"+item.slug}
    width={800} height={800} alt={item.alt} className="aspect-square w-full bg-black/5 object-contain"/>;
}

export function Cards({items,modern=false}:{items:Card[];modern?:boolean}){
  return <>
    <Refresh/>
    <ul className={cardGridClass}>
      {items.map(item=><li key={item.slug} className="min-w-0">
        <Link prefetch={false} className="block space-y-2 hover:underline" href={"/shop/product/"+item.slug+(modern?"?direction=silver":"")}>
          <Photo item={item}/><h3 className="text-xl">{item.name}</h3>
          <p className="font-sans text-sm">{[item.material,item.size].filter(Boolean).join(" · ")}</p>
          <div className="flex flex-wrap justify-between gap-2"><strong>{money(item.price)}</strong><Stock count={item.available}/></div>
        </Link>
      </li>)}
    </ul>
  </>;
}

export function Groups({groups,kind}:{groups:Group[];kind:Group["kind"]}){
  const choices=groups.filter(g=>g.kind===kind);
  if(!choices.length) return null;
  return <section>
    <h2 className="mb-3 text-2xl">{kind==="category"?"Shop by category":"Collections"}</h2>
    <div className="flex flex-wrap gap-2">{choices.map(g=><Link key={g.slug} prefetch={false}
      className="border border-current/30 px-4 py-3 font-sans text-sm hover:underline" href={"/shop/"+kind+"/"+g.slug}>{g.name}</Link>)}</div>
  </section>;
}
