import Link from "next/link";
import {ChevronDown,SlidersHorizontal,X} from "lucide-react";
import {money} from "@/lib/money";
import styles from "./jewellery.module.css";
import {Checkbox} from "@/components/lightswind/checkbox";
import {notFound} from "next/navigation";
import {filters,slug,type Query} from "@/lib/validation/discovery";
import {discover} from "@/server/store";
import {Frame,Cards} from "./store";
import {CatalogueBreadcrumb} from "./breadcrumb";
import {CataloguePagination} from "./pagination";
import {PriceFilter} from "./price-filter";

type GroupRoute = {kind: string; slug: string};
type ParsedFilters = NonNullable<ReturnType<typeof filters>>;

export function Browse({raw,group}:{raw:Query;group?:GroupRoute}){
  if(group&&(!["category","collection"].includes(group.kind)||!slug(group.slug))) notFound();
  const parsed=filters(group?{...raw,[group.kind]:group.slug}:raw);
  if(!parsed) return <Frame><h1 className="text-3xl">Check your filters</h1>
    <p>Use up to 80 characters and prices with at most two decimal places.</p>
    <Link href="/shop" className="underline">Clear filters</Link></Frame>;
  return <BrowseContent parsed={parsed} group={group}/>;
}

async function BrowseContent({parsed,group}:{parsed:ParsedFilters;group?:GroupRoute}){
  const {args,values}=parsed;
  const [{groups,items,total},highest]=await Promise.all([
    discover(args),
    discover({ordering:"high"}).catch(()=>null),
  ]);
  const selected=group&&groups.find(g=>g.kind===group.kind&&g.slug===group.slug);
  if(group&&!selected) notFound();
  const page=args.page_number;
  const pages=Math.min(1000,Math.ceil(total/12));
  function pageUrl(next:number){
    const query=new URLSearchParams(values);
    if(selected) query.delete(selected.kind);
    if(next===1) query.delete("page");
    else query.set("page",String(next));
    const path=selected?"/shop/"+selected.kind+"/"+selected.slug:"/shop";
    return query.size?path+"?"+query:path;
  }
  // Keep the route and sibling choices; a new selection always starts on page one.
  const chips: {key:string; label:string; href:string}[]=[];
  function choice(key:string,label:string){
    if(!values.has(key)) return;
    const query=new URLSearchParams(values);
    query.delete(key);
    query.delete("page");
    const keep=selected&&selected.kind!==key;
    if(keep) query.delete(selected.kind);
    const route=keep?"/shop/"+selected.kind+"/"+selected.slug:"/shop";
    chips.push({key,label,href:query.size?route+"?"+query:route});
  }
  choice("q","“"+args.term+"”");
  for(const kind of ["category","collection"] as const){
    const name=groups.find(g=>g.kind===kind&&g.slug===args[kind])?.name;
    choice(kind,name??(kind==="category"?"Category":"Collection"));
  }
  choice("min","From "+money(args.minimum));
  choice("max","Up to "+money(args.maximum));
  choice("stock","In stock");
  const sortLabels:Record<string,string>={featured:"Featured",newest:"Newest",low:"Price, low to high",high:"Price, high to low"};
  if(args.ordering!=="featured") choice("sort",sortLabels[args.ordering]);
  return <Frame groups={groups}>
    <div className={styles.catalogue}>
    {selected && <CatalogueBreadcrumb current={selected.name}/>}
    <div className={styles.heading}>
      <h1>{selected?.name??"All jewellery"}</h1>
      <p role="status" className="font-sans">{total} {total===1?"piece":"pieces"}</p>
    </div>
    <form action="/shop" method="get" role="search" aria-label="Catalogue filters" key={values.toString()}>
      <details className={styles.refine}>
        <summary>
          <SlidersHorizontal aria-hidden="true" size={17}/>
          Filters &amp; sort
          <span className={styles.sort}>{sortLabels[args.ordering]}</span>
          <ChevronDown aria-hidden="true" size={18}/>
        </summary>
        <div className={styles.controls}>
      <label className="min-w-0 sm:col-span-2">Search jewellery
        <input name="q" type="search" maxLength={80} defaultValue={args.term} placeholder="Name, material or occasion"/></label>
      {(["category","collection"] as const).map(kind=><label key={kind} className="min-w-0">
        {kind==="category"?"Category":"Collection"}
        <select name={kind} defaultValue={args[kind]??""} className="mt-2 block w-full rounded-md border bg-white p-3">
          <option value="">All</option>
          {groups.filter(g=>g.kind===kind).map(g=><option key={g.slug} value={g.slug}>{g.name}</option>)}
        </select></label>)}
      <PriceFilter catalogueMaximum={highest?.items[0]?.price ?? 0}
        initialMin={values.get("min")??""} initialMax={values.get("max")??""}/>
      <label>Sort by<select className="mt-2 block w-full rounded-md border bg-white p-3" name="sort" defaultValue={args.ordering}>
        <option value="featured">Featured</option><option value="newest">Newest</option>
        <option value="low">Price, low to high</option><option value="high">Price, high to low</option>
      </select></label>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <Checkbox name="stock" value="1" defaultChecked={args.available_only}/>
        In stock only
      </label>
      <button className={styles.apply} type="submit">Apply filters</button>
        </div>
      </details>
    </form>
    {!!chips.length&&<div className={styles.choices}>
      {chips.map(chip=><Link prefetch={false} key={chip.key} href={chip.href} aria-label={"Remove filter: "+chip.label}>
        <span>{chip.label}</span><X aria-hidden="true" size={14}/>
      </Link>)}
      <Link className={styles.clear} prefetch={false} href="/shop">Clear filters</Link>
    </div>}
    {!items.length&&<div className={styles.empty}>
      <p>{total?"This page is empty.":"No matching jewellery. Try another search or clear the filters."}</p>
      <Link href={total?pageUrl(1):"/shop"}>{total?"Return to the first page":"All jewellery"}</Link>
    </div>}
    <div className={styles.results}><Cards items={items} prioritizeFirst/></div>
    <CataloguePagination page={page} pages={pages} hrefForPage={pageUrl}/>
    </div>
  </Frame>;
}
