import Link from "next/link";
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
  return <Frame groups={groups}>
    {selected && <CatalogueBreadcrumb current={selected.name}/>}
    <h1 className="text-4xl">{selected?.name??"All jewellery"}</h1>
    <form action="/shop" method="get" role="search" key={values.toString()} className="grid items-end gap-4 border-y border-current/20 py-6 sm:grid-cols-2 lg:grid-cols-4">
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
      <button type="submit">Apply filters</button>
    </form>
    <div className="flex items-center justify-between gap-3 font-sans text-sm"><p role="status">{total} {total===1?"piece":"pieces"}</p>
      <Link href="/shop" className="py-3 underline">Clear filters</Link></div>
    {!items.length&&<p>{total?"This page is empty.":"No matching jewellery. Try another search or clear the filters."}</p>}
    <Cards items={items}/>
    <CataloguePagination page={page} pages={pages} hrefForPage={pageUrl}/>
  </Frame>;
}
