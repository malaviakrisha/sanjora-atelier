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
import {money} from "@/lib/money";
import "./frame.css";
import {CartDrawer} from "@/features/cart/cart-drawer";

export function Frame({children,groups}:{children:ReactNode;groups?:Group[]}){
  return <div className="min-h-screen bg-[#fffaf3] text-[#522c36]">
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-12 focus:z-[100] focus:rounded-md focus:bg-white focus:px-4 focus:py-3 focus:font-sans focus:text-sm">Skip to catalogue</a>
    <p className="bg-[#302528] py-2 text-center font-sans text-xs tracking-wide text-white">Local preview · Sample products only</p>
    {/* Keeps the preview warning in view after the in-flow notice and header scroll away. */}
    <TopStickyBar showOnScroll scrollThreshold={160} duplicate
      className="bg-[#302528] py-2 font-sans text-xs tracking-wide">Local preview · Sample products only</TopStickyBar>
    <CataloguePending fallback={<CatalogueLoading/>} header={
    <header className="atelier-masthead">
      <Link href="/" className="atelier-signature" aria-label="Sanjora Atelier">
        Sanjora <span>Atelier</span>
      </Link>
      <div className="atelier-tools">
        <ExpandableSearchBar action="/shop" placeholder="Search jewellery" className="font-sans"/>
        <CartDrawer/>
      </div>
      <Navigation groups={groups} info={info}/>
    </header>
    } footer={
    <footer className="atelier-footer">
      <div className="atelier-directory">
        <p className="atelier-signature" aria-hidden="true">Sanjora <span>Atelier</span></p>
        {[
          {title:"Customer care", keys:["contact","shipping","returns","care"]},
          {title:"Atelier", keys:["about","terms","privacy"]},
        ].map(({title,keys})=><div key={title}>
          <h2>{title}</h2>
          <ul>{keys.map(key=><li key={key}><Link href={"/shop/info/"+key}>{info[key]}</Link></li>)}</ul>
        </div>)}
      </div>
    </footer>
    }>{children}</CataloguePending>
  </div>;
}

export const info:Record<string,string>={about:"About",contact:"Contact and grievances",shipping:"Shipping",
  returns:"Cancellations and refunds",terms:"Terms",privacy:"Privacy",care:"Jewellery care"};

export {money};

export function Stock({count}:{count:number}){
  return <span role="status" className="font-sans text-sm">{count===0?"Sold out":"Only "+count+" left"}</span>;
}

export function Photo({item,priority=false}:{item:Card;priority?:boolean}){
  return <Image unoptimized loading={priority?"eager":"lazy"} fetchPriority={priority?"high":undefined} src={"/shop/photo/"+item.slug}
    width={800} height={800} alt={item.alt} className="aspect-square w-full bg-black/5 object-contain"/>;
}

export function Cards({items,prioritizeFirst=false}:{items:Card[];prioritizeFirst?:boolean}){
  return <>
    <Refresh/>
    <ul className={cardGridClass}>
      {items.map((item,index)=><li key={item.slug} data-sold-out={item.available===0||undefined} className="min-w-0">
        <Link prefetch={false} className="block space-y-2 hover:underline" href={"/shop/product/"+item.slug}>
          <Photo item={item} priority={prioritizeFirst&&index===0}/><h3 className="text-xl">{item.name}</h3>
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
