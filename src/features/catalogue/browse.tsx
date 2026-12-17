import Image from "next/image";
import Link from "next/link";
import {Grid2X2, Search, X} from "lucide-react";
import {notFound} from "next/navigation";
import {Checkbox} from "@/components/lightswind/checkbox";
import {money} from "@/lib/money";
import {filters, slug, type Query} from "@/lib/validation/discovery";
import {discover} from "@/server/store";
import {CatalogueBreadcrumb} from "./breadcrumb";
import {FilterSheet} from "./filter-sheet";
import {CatalogueSort} from "./catalogue-sort";
import {CataloguePagination} from "./pagination";
import {PriceFilter} from "./price-filter";
import {Cards, Frame} from "./store";
import styles from "./browse.module.css";

type GroupRoute = {kind: string; slug: string};
type ParsedFilters = NonNullable<ReturnType<typeof filters>>;

const orders = [
  {value:"featured", label:"Featured"},
  {value:"newest", label:"Newest"},
  {value:"low", label:"Price, low to high"},
  {value:"high", label:"Price, high to low"},
] as const;

function HiddenFields({values, except}: {values: URLSearchParams; except: string[]}) {
  return Array.from(values, ([name, value]) => !except.includes(name) &&
    <input type="hidden" key={name} name={name} value={value}/>);
}

export function Browse({raw, group}: {raw: Query; group?: GroupRoute}) {
  if(group&&(!["category","collection"].includes(group.kind)||!slug(group.slug))) notFound();
  const parsed=filters(group?{...raw,[group.kind]:group.slug}:raw);
  if(!parsed) return <Frame><div className={styles.empty}>
    <h1>Check your filters</h1>
    <p>Use up to 80 characters and prices with at most two decimal places.</p>
    <Link href="/shop">Clear filters</Link>
  </div></Frame>;
  return <BrowseContent parsed={parsed} group={group}/>;
}

async function BrowseContent({parsed, group}: {parsed: ParsedFilters; group?: GroupRoute}) {
  const {args, values}=parsed;
  const [{groups, items, total}, highest]=await Promise.all([
    discover(args),
    discover({ordering:"high"}).catch(()=>null),
  ]);
  const selected=group&&groups.find(g=>g.kind===group.kind&&g.slug===group.slug);
  if(group&&!selected) notFound();
  const path=selected?"/shop/"+selected.kind+"/"+selected.slug:"/shop";
  const categories=groups.filter(g=>g.kind==="category");
  const page=args.page_number;
  const pages=Math.min(1000,Math.ceil(total/12));
  const formValues=new URLSearchParams(values);
  formValues.delete("page");
  if(selected) formValues.delete(selected.kind);

  function hrefFor(destination: string, query: URLSearchParams) {
    return query.size?destination+"?"+query:destination;
  }
  function pageUrl(next: number) {
    const query=new URLSearchParams(formValues);
    if(next!==1) query.set("page",String(next));
    return hrefFor(path,query);
  }
  function categoryUrl(category?: string) {
    const query=new URLSearchParams(values);
    query.delete("page");
    query.delete("category");
    if(!category) query.delete("collection");
    return hrefFor(category?"/shop/category/"+category:"/shop",query);
  }

  // Each chip removes only its named choice; remaining values are validated and retained.
  const chips: {key:string; label:string; href:string}[]=[];
  function choice(key: string,label: string) {
    if(!values.has(key)) return;
    const query=new URLSearchParams(formValues);
    query.delete(key);
    chips.push({key,label,href:hrefFor(selected?.kind===key?"/shop":path,query)});
  }
  choice("q","“"+args.term+"”");
  for(const kind of ["category","collection"] as const) {
    const name=groups.find(g=>g.kind===kind&&g.slug===args[kind])?.name;
    choice(kind,name??(kind==="category"?"Category":"Collection"));
  }
  choice("min","From "+money(args.minimum));
  choice("max","Up to "+money(args.maximum));
  choice("stock","In stock");
  if(args.ordering!=="featured") choice("sort",orders.find(order=>order.value===args.ordering)?.label??"Featured");
  const filterCount=Number(Boolean(args.term))+Number(values.has("min")||values.has("max"))+Number(args.available_only);

  const filterForm=<form action={path} method="get" aria-label="Catalogue filters" className={styles.filterForm}>
    <HiddenFields values={formValues} except={["q","min","max","stock"]}/>
    <div className={styles.filterBlock}>
      <label>Search jewellery
        <input name="q" type="search" maxLength={80} defaultValue={args.term}/>
      </label>
    </div>
    <div className={styles.filterBlock}>
      <PriceFilter catalogueMaximum={highest?.items[0]?.price??0}
        initialMin={values.get("min")??""} initialMax={values.get("max")??""}/>
    </div>
    <div className={styles.filterBlock}>
      <label className={styles.inStock}>
        <Checkbox name="stock" value="1" defaultChecked={args.available_only}/>
        In stock only
      </label>
    </div>
    <button className={styles.apply} type="submit">Apply filters</button>
  </form>;

  return <Frame groups={groups}>
    <div className={styles.catalogue}>
      <CatalogueBreadcrumb current={selected?.name}/>
      <header className={styles.pageHead}>
        <h1>{selected?.name??"All jewellery"}</h1>
        <p role="status">{total} {total===1?"piece":"pieces"}</p>
      </header>

      {!!categories.length&&<nav aria-label="Categories" className={styles.pills}>
        <Link prefetch={false} data-catalogue-page href={categoryUrl()} aria-current={!args.category&&!args.collection?"page":undefined}>
          <span className={styles.thumb}><Grid2X2 aria-hidden="true" size={17} strokeWidth={1.55}/></span>
          All jewellery
        </Link>
        {categories.map(category=>{
          // Use an approved photo already present in the current reads; never add requests per category.
          const photo=items.find(item=>item.groups.includes(category.slug))??highest?.items.find(item=>item.groups.includes(category.slug));
          return <Link prefetch={false} data-catalogue-page key={category.slug} href={categoryUrl(category.slug)}
            aria-current={args.category===category.slug?"page":undefined}>
            {photo&&<span className={styles.thumb}>
              <Image src={"/shop/photo/"+photo.slug} alt="" width={36} height={36} loading="lazy" unoptimized/>
            </span>}
            {category.name}
          </Link>;
        })}
      </nav>}

      <div className={styles.layout}>
        <aside aria-label="Filters" className={styles.desktopFilters}>
          <div className={styles.filterHead}><h2>Filters</h2><Link prefetch={false} href={path} data-catalogue-page>Clear all</Link></div>
          {<div key={values.toString()}>{filterForm}</div>}
        </aside>
        <section aria-label="Results" className={styles.resultArea}>
          <div className={styles.toolbar}>
            <FilterSheet key={values.toString()} count={filterCount} clearHref={path}>{filterForm}</FilterSheet>
            <CatalogueSort path={path} ordering={args.ordering} key={values.toString()}
              fields={<HiddenFields values={formValues} except={["sort"]}/>}>
              {orders.map(order=><option key={order.value} value={order.value}>{order.label}</option>)}
            </CatalogueSort>
          </div>
          {!!chips.length&&<div className={styles.chips} aria-label="Active filters">
            {chips.map(chip=><Link prefetch={false} data-catalogue-page key={chip.key} href={chip.href} aria-label={"Remove filter: "+chip.label}>
              <span>{chip.label}</span><X aria-hidden="true" size={14}/>
            </Link>)}
            <Link className={styles.clear} prefetch={false} data-catalogue-page href={path}>Clear filters</Link>
          </div>}
          {!items.length
            ? <div className={styles.empty}>
                <Search aria-hidden="true" size={24}/>
                <p>{total?"This page is empty.":"No matching jewellery. Try another search or clear the filters."}</p>
                <Link prefetch={false} data-catalogue-page href={total?pageUrl(1):formValues.size?path:"/shop"}>
                  {total?"Return to the first page":"Clear filters"}
                </Link>
              </div>
            : <div className={styles.results}><Cards items={items} prioritizeFirst/></div>}
          <CataloguePagination page={page} pages={pages} hrefForPage={pageUrl}/>
        </section>
      </div>
    </div>
  </Frame>;
}
