import Image from "next/image";
import Link from "next/link";
import {Plus, Search, UserRound} from "lucide-react";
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

const infoLinks = (keys: string[]) => keys.map(key=>({href:"/shop/info/"+key,label:info[key]}));

function Footer({groups}: {groups?: Group[]}) {
  const shop = [{href:"/shop",label:"All jewellery"}, ...(groups??[]).filter(g=>g.kind==="category").map(
    g=>({href:"/shop/category/"+g.slug,label:g.name})
  )];
  const directory = [
    {title:"Shop", links:shop},
    {title:"Customer care", links:infoLinks(["contact","shipping","returns","care"])},
    {title:"Atelier", links:infoLinks(["about","terms","privacy"])},
    {title:"Checkout", links:[{href:"/cart",label:"Shopping cart"},{href:"/account/orders",label:"My orders"}]},
  ];
  function links(items: {href:string;label:string}[]) {
    return <ul>{items.map(item=><li key={item.href}>
      <Link prefetch={false} href={item.href}>{item.label}</Link>
    </li>)}</ul>;
  }
  return <footer className="atelier-footer">
    <div className="atelier-wrap">
      <div className="atelier-directory">
        <Link href="/" aria-label="Sanjora Atelier" className="atelier-signature"><b>Sanjora</b><span>Atelier</span></Link>
        {directory.map(({title,links:items})=><div className="atelier-footer-group" key={title}>
          <section className="atelier-footer-desktop"><h2>{title}</h2>{links(items)}</section>
          <details className="atelier-footer-mobile">
            <summary>{title}<Plus aria-hidden="true" size={16} strokeWidth={1.5}/></summary>
            {links(items)}
          </details>
        </div>)}
      </div>
      <div aria-hidden="true" className="atelier-footer-mark">Sanjora</div>
      <p className="atelier-copyright">© {new Date().getUTCFullYear()} Sanjora Atelier</p>
    </div>
  </footer>;
}

export function Frame({children,groups}:{children:ReactNode;groups?:Group[]}){
  return <div className="atelier-shell min-h-screen bg-atelier-paper text-atelier-ink">
    <a href="#main" className="atelier-skip">Skip to catalogue</a>
    <CataloguePending fallback={<CatalogueLoading/>} header={
      <div className="atelier-sticky-frame">
        {/* One visible notice stays above the header, without a duplicate announcement. */}
        <TopStickyBar show inFlow className="atelier-preview-bar">
          <span>Local preview</span><i aria-hidden="true"/><span>Sample products only</span>
        </TopStickyBar>
        <header className="atelier-masthead">
          <div className="atelier-wrap atelier-masthead-inner">
            <Navigation groups={groups} info={info}/>
            <Link href="/" className="atelier-signature" aria-label="Sanjora Atelier">
              <b>Sanjora</b><span>Atelier</span>
            </Link>
            <div className="atelier-tools">
              <noscript><Link href="/shop" aria-label="Search catalogue" className="atelier-icon">
                <Search aria-hidden="true" size={18}/>
              </Link></noscript>
              <ExpandableSearchBar action="/shop" placeholder="Search jewellery" className="atelier-search" wideTrigger expandedWidth="16rem"/>
              <Link href="/account" aria-label="Account" className="atelier-icon atelier-account" title="Account">
                <UserRound aria-hidden="true" size={18} strokeWidth={1.6}/>
              </Link>
              <CartDrawer/>
            </div>
          </div>
        </header>
      </div>
    } footer={<Footer groups={groups}/>}>{children}</CataloguePending>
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

export function Cards({items,prioritizeFirst=false,refresh=true}:{items:Card[];prioritizeFirst?:boolean;refresh?:boolean}){
  return <>
    {refresh&&<Refresh/>}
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
