import Link from "next/link";
import {ImageReveal} from "@/components/lightswind/image-reveal";
import {discover,type Group} from "@/server/store";
import {Cards,Frame,Groups,Photo} from "./store";

// Each visible category borrows the photo of its first product in that category's
// Featured order (positions are set per group), so the owner steers it with the
// existing manual positions. One public read per visible category, made in parallel.
// A failed read leaves that row without a photo.
async function categoryRows(groups:Group[]){
  const categories=groups.filter(g=>g.kind==="category");
  const leads=await Promise.all(categories.map(g=>discover({category:g.slug}).then(r=>r.items[0],()=>undefined)));
  return categories.map((g,i)=>({href:"/shop/category/"+g.slug,label:g.name,
    image:leads[i]&&"/shop/photo/"+leads[i].slug}));
}

export async function StoreHome({modern}:{modern:boolean}){
  const data=await discover().catch(()=>null);
  const arrivals=data?.groups.some(g=>g.slug==="new-arrivals")?
    await discover({collection:"new-arrivals",ordering:"newest"}).catch(()=>null):null;
  const lead=data?.items[0];
  const categories=data?await categoryRows(data.groups):[];
  return <Frame modern={modern} groups={data?.groups??[]}>
    <nav aria-label="Design preview" className="flex flex-wrap gap-4 font-sans text-sm">
      <Link aria-current={!modern?"page":undefined} className="py-2 aria-current:underline" href="/">A · Rose and ivory</Link>
      <Link aria-current={modern?"page":undefined} className="py-2 aria-current:underline" href="/?direction=silver">B · Ink and silver</Link>
    </nav>
    <section className={modern?"space-y-6":"grid items-center gap-6 bg-[#f4e6db] p-6 md:grid-cols-2 md:p-12"}>
      <div className="space-y-6">
        <p className="font-sans text-xs uppercase tracking-[.25em]">Sanjora Atelier</p>
        <h1 className={modern?"text-5xl font-semibold tracking-tight md:text-7xl":"text-5xl italic md:text-7xl"}>Everyday jewellery</h1>
        <Link className="inline-block bg-[#39272b] px-6 py-4 font-sans text-sm text-white" href="/shop">Explore the catalogue →</Link>
      </div>
      {lead&&!modern&&<Link prefetch={false} href={"/shop/product/"+lead.slug}><Photo item={lead} priority/></Link>}
    </section>
    {!data?<p role="alert">The catalogue is temporarily unavailable. <Link href="/shop" className="underline">Try again</Link></p>:<>
      {!!categories.length&&<section><h2 className="mb-3 text-2xl">Shop by category</h2><ImageReveal items={categories}/></section>}
      {data.items.length?<section><h2 className="mb-5 text-3xl">Featured pieces</h2><Cards items={data.items.slice(0,4)} modern={modern}/></section>:
        <p>No pieces are published yet.</p>}
      <Groups groups={data.groups} kind="collection"/>
      {!!arrivals?.items.length&&<section><h2 className="mb-5 text-3xl">New arrivals</h2><Cards items={arrivals.items.slice(0,4)} modern={modern}/></section>}
    </>}
  </Frame>;
}
