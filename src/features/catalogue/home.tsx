import Link from "next/link";
import {ArrowRight, ArrowUpRight} from "lucide-react";
import {ImageReveal} from "@/components/lightswind/image-reveal";
import {discover, type Group} from "@/server/store";
import {HeroParallax} from "@/components/lightswind/hero-parallax";
import {Cards, Frame} from "./store";
import styles from "./home.module.css";

// One anonymous read per category, in parallel, so the first Featured
// product in each group supplies its thumbnail. The link works without it.
async function categoryRows(groups: Group[]) {
  const categories = groups.filter(g => g.kind === "category");
  const leads = await Promise.all(categories.map(g =>
    discover({category: g.slug}).then(r => r.items[0], () => undefined)
  ));
  return categories.map((g, i) => ({
    href: "/shop/category/" + g.slug, label: g.name,
    image: leads[i] && "/shop/photo/" + leads[i].slug,
  }));
}

export async function StoreHome() {
  const data = await discover().catch(() => null);
  const collections = data?.groups.filter(g => g.kind === "collection") ?? [];
  const [arrivals, categories] = await Promise.all([
    collections.some(g => g.slug === "new-arrivals")
      ? discover({collection: "new-arrivals", ordering: "newest"}).catch(() => null) : null,
    data ? categoryRows(data.groups) : [],
  ]);
  const featured = data?.items.slice(0, 4) ?? [];
  // Do not show the same four pieces twice in a small shop. Preserve the
  // catalogue's own order and keep the full New arrivals collection linked.
  const recent = arrivals?.items.filter(item =>
    !featured.some(piece => piece.slug === item.slug)
  ).slice(0, 4) ?? [];
  const pictures = featured.map(item => ({
    image: "/shop/photo/" + item.slug, href: "/shop/product/" + item.slug,
    title: item.name, alt: item.alt,
  }));

  return <Frame groups={data?.groups ?? []}>
    <div className={styles.home}>
      <HeroParallax items={pictures} align="left" drift={9} scrollRange={115}
        gap={12} radius={3} tilt={-7} className={styles.cover}
        eyebrow="Sanjora Atelier"
        title={<>Everyday <em>jewellery</em></>}
        actions={<Link className={styles.primary} href="/shop">
          Explore the catalogue <ArrowRight size={19} aria-hidden="true"/>
        </Link>}/>
      {!data ? <p role="alert">The catalogue is temporarily unavailable. <Link href="/shop" className="underline">Try again</Link></p> : <>
        {featured.length ? <section className={styles.edit}>
          <div className={styles.head}>
            <h2>Featured <em>pieces</em></h2>
            <Link href="/shop" className={styles.more} aria-label="View all jewellery">View all <ArrowRight aria-hidden="true" size={17}/></Link>
          </div>
          <Cards items={featured}/>
        </section> : <p>No pieces are published yet.</p>}
        {!!categories.length && <section className={styles.directory}>
          <h2>Shop by <em>category</em></h2>
          <ImageReveal items={categories} className={styles.categories}/>
        </section>}
        {!!recent.length && <section className={styles.edit}>
          <div className={styles.head}>
            <h2>New <em>arrivals</em></h2>
            <Link className={styles.more} prefetch={false} href="/shop/collection/new-arrivals" aria-label="View all new arrivals">
              View all <ArrowRight aria-hidden="true" size={17}/>
            </Link>
          </div>
          <Cards items={recent}/>
        </section>}
        {!!collections.length && <section className={styles.directory}>
          <h2>Collections</h2>
          <ul className={styles.collections}>
            {collections.map(group => <li key={group.slug}>
              <Link prefetch={false} href={"/shop/collection/" + group.slug}>
                {group.name}<ArrowUpRight aria-hidden="true" size={20}/>
              </Link>
            </li>)}
          </ul>
        </section>}
      </>}
    </div>
  </Frame>;
}
