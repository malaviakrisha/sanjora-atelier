import Image from "next/image";
import Link from "next/link";
import {ArrowRight, ArrowUpRight} from "lucide-react";
import {ImageReveal} from "@/components/lightswind/image-reveal";
import {discover, type Group} from "@/server/store";
import {HeroParallax} from "@/components/lightswind/hero-parallax";
import {FlipWords} from "@/components/lightswind/flip-words";
import {Cards, Frame, money} from "./store";
import {Refresh} from "./refresh";
import {FeaturedShelf} from "./featured-shelf";
import ThreeDImageCarousel from "@/components/lightswind/3d-image-carousel";
import styles from "./home.module.css";

// One existing anonymous read per visible category. The first featured listing
// supplies the photo, and a missing image never removes the category link.
async function categoryRows(groups: Group[]) {
  const categories=groups.filter(g=>g.kind==="category");
  const leads=await Promise.all(categories.map(g=>discover({category:g.slug}).then(r=>r.items[0],()=>undefined)));
  return categories.map((g,i)=>({
    href:"/shop/category/"+g.slug,label:g.name,
    image:leads[i]&&"/shop/photo/"+leads[i].slug,
  }));
}

export async function StoreHome() {
  // Private, opt-in design review only. Never bind artwork to a listing.
  const previewArt=process.env.APP_ENV==="local" && process.env.SANJORA_DUMMY_EDITORIAL==="1";
  const data=await discover().catch(()=>null);
  const groups=data?.groups??[];
  const collections=groups.filter(g=>g.kind==="collection");
  const latest=collections.find(g=>g.slug==="new-arrivals");
  const [arrivals,categories]=await Promise.all([
    latest?discover({collection:latest.slug,ordering:"newest"}).catch(()=>null):null,
    data?categoryRows(groups):[],
  ]);
  const items=data?.items??[];
  const featured=items.slice(0,4);
  const recent=arrivals?.items.slice(0,5)??[];
  const hero=featured[0];
  const heroCategories=hero&&groups.filter(g=>g.kind==="category"&&hero.groups.includes(g.slug));
  const shelves=[
    {id:"all",label:"All",content:<Cards items={featured} refresh={false}/>},
    ...groups.filter(group=>group.kind==="category").flatMap(group=>{
      const pieces=items.filter(item=>item.groups.includes(group.slug)).slice(0,4);
      return pieces.length?[{id:"category-"+group.slug,label:group.name,content:<Cards items={pieces} refresh={false}/>}]:[];
    }).slice(0,4),
  ];

  return <Frame groups={groups}>
    <div className={styles.home}>
      <HeroParallax display="atelier" items={previewArt?[{image:"/preview-art/brass-arc",alt:"Illustrative study of a brass ribbon against rose plaster"}]:hero?[{
        image:"/shop/photo/"+hero.slug, href:"/shop/product/"+hero.slug, title:hero.name, alt:hero.alt,
      }]:[]} className={previewArt?styles.cover+" "+styles.editorialCover:styles.cover} eyebrow="Sanjora Atelier"
        title={<>Everyday <em><FlipWords words={["jewellery"]} variant="flap" stagger={0.032} tiles={false}/></em></>}
        atelierCredit={previewArt?<span className={styles.artCaption}>AI-generated editorial study · preview only</span>:hero&&<>
          <strong>{hero.name}</strong>
          <small>{heroCategories?.[0]&&<>{heroCategories[0].name} · </>}{money(hero.price)}</small>
        </>}
        actions={<div className={styles.actions}>
          <Link className={styles.primary} href="/shop">
            Explore the catalogue <ArrowRight size={19} aria-hidden="true"/>
          </Link>
          {latest&&<Link className={styles.more} prefetch={false} href={"/shop/collection/"+latest.slug}>See new arrivals</Link>}
        </div>}/>
      {!data?<p role="alert">The catalogue is temporarily unavailable. <Link href="/shop" className="underline">Try again</Link></p>:<>
        {!!categories.length&&<section aria-labelledby="shop-by-category">
          <div className={styles.head}>
            <h2 id="shop-by-category">Shop by <em>category</em></h2>
          </div>
          <ImageReveal items={categories} className={styles.categories}/>
        </section>}
        {featured.length?<section className={styles.feature} aria-labelledby="featured-pieces">
          <div className={styles.head}>
            <h2 id="featured-pieces">Featured <em>pieces</em></h2>
            <Link href="/shop" className={styles.more} aria-label="View all jewellery">View all <ArrowRight aria-hidden="true" size={17}/></Link>
          </div>
          <Refresh/>
          <FeaturedShelf panels={shelves}/>
        </section>:<p>No pieces are published yet.</p>}
        {!!recent.length&&<section className={styles.dark} aria-labelledby="new-arrivals">
          <div className={styles.head}>
            <h2 id="new-arrivals">New <em>arrivals</em></h2>
            <Link className={styles.more} prefetch={false} href="/shop/collection/new-arrivals" aria-label="View all new arrivals">
              View all <ArrowRight aria-hidden="true" size={17}/>
            </Link>
          </div>
          <Refresh/>
          <ThreeDImageCarousel slides={recent.map(item=>({
            id:item.slug, src:"/shop/photo/"+item.slug, href:"/shop/product/"+item.slug,
            title:item.name, price:money(item.price), alt:item.alt, available:item.available,
          }))}/>
        </section>}
        {!!collections.length&&<section className={styles.directory} aria-labelledby="collections">
          <div>
            <h2 id="collections">Collections</h2>
            {previewArt&&<figure className={styles.editorialInset}>
              <Image unoptimized src="/preview-art/rose-organza" alt="" width={900} height={600} loading="lazy"/>
              <figcaption>AI-generated editorial study · preview only</figcaption>
            </figure>}
          </div>
          <ul className={styles.collections}>
            {collections.map((group,index)=>{
              const piece=[...items,...recent].find(item=>item.groups.includes(group.slug));
              return <li key={group.slug}>
                <Link prefetch={false} href={"/shop/collection/"+group.slug}>
                  <span className={styles.collectionIndex} aria-hidden="true">{String(index+1).padStart(2,"0")}</span>
                  {piece&&<Image className={styles.collectionThumb} unoptimized src={"/shop/photo/"+piece.slug}
                    width={56} height={56} loading="lazy" alt=""/>}
                  <strong>{group.name}</strong>
                  <span className={styles.collectionArrow}><ArrowUpRight aria-hidden="true" size={20}/></span>
                </Link>
              </li>;
            })}
          </ul>
        </section>}
      </>}
    </div>
  </Frame>;
}
