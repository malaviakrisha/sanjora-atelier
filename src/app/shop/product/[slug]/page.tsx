import Link from "next/link";
import {LockKeyhole, Tags, Truck} from "lucide-react";
import {notFound} from "next/navigation";
import {Accordion,AccordionContent,AccordionItem,AccordionTrigger} from "@/components/lightswind/accordion";
import {Lens} from "@/components/lightswind/lens";
import {OwnerContact} from "@/components/owner-contact";
import {CatalogueBreadcrumb} from "@/features/catalogue/breadcrumb";
import {discover,product} from "@/server/store";
import {Cards,Frame,money,Photo} from "@/features/catalogue/store";
import {Refresh} from "@/features/catalogue/refresh";
import {AddToCart} from "@/features/cart/add-to-cart";
import {previewMetadata,productStructuredData,serializeStructuredData} from "@/lib/storefront-seo";
import "./product-story.css";

export async function generateMetadata({params}:PageProps<"/shop/product/[slug]">){
  const {slug}=await params;
  const item=await product(slug);
  if(!item) notFound();
  return previewMetadata("/shop/product/"+item.slug,item.name+" | Sanjora Atelier",item.description.slice(0,160));
}

export default async function Detail({params}:PageProps<"/shop/product/[slug]">){
  const {slug}=await params;
  const item=await product(slug);
  if(!item) notFound();
  // Use the same public discovery read the shared navigation would make.
  // Render related pieces only if this result actually contains the category.
  const catalogue=await discover().catch(()=>null);
  const groups=catalogue?.groups??[];
  const category=groups.find(group=>group.kind==="category"&&item.groups.includes(group.slug));
  const related=category?(catalogue?.items??[])
    .filter(piece=>piece.slug!==item.slug&&piece.groups.includes(category.slug)).slice(0,4):[];
  const available=item.available>0;
  const price=money(item.price);
  const structuredData=productStructuredData(item);
  return <Frame groups={groups}>
    {structuredData&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:serializeStructuredData(structuredData)}}/>}
    <Refresh/>
    <div className="sj-piece">
      <CatalogueBreadcrumb current={item.name}/>
      <article className="sj-piece-grid">
        <figure className="sj-piece-figure">
          <Lens className="sj-piece-lens" zoom={2.5} size={144}><Photo item={item} priority/></Lens>
          <figcaption className="sj-piece-zoom-hint">Hover to zoom</figcaption>
        </figure>
        <div className="sj-piece-info">
          <header className="sj-piece-title">
            {category&&<Link className="sj-piece-category" href={"/shop/category/"+category.slug}>{category.name}</Link>}
            <h1>{item.name}</h1>
            <p className="sj-piece-price"><span>{price}</span> <small>including GST</small></p>
            <p role="status" className="sj-piece-stock" data-available={available}>
              <span aria-hidden="true"/>{available?<><span className="sj-piece-stock-label">In stock</span><small>Only {item.available} left</small></>:"Sold out"}
            </p>
          </header>
          <p className="sj-piece-description">{item.description}</p>
          {item.claim&&<p className="sj-piece-description">{item.claim}</p>}
          <AddToCart id={item.id} available={item.available} price={price}/>
          <div className="sj-piece-contact"><OwnerContact/></div>
          <ul className="sj-piece-facts">
            <li><Tags aria-hidden="true" size={18} strokeWidth={1.5}/> Prices include GST</li>
            <li><LockKeyhole aria-hidden="true" size={18} strokeWidth={1.5}/> Prepaid checkout through Razorpay</li>
            <li><Truck aria-hidden="true" size={18} strokeWidth={1.5}/><Link href="/shop/info/shipping">Shipping</Link></li>
          </ul>
          <Accordion className="sj-piece-specs" type="multiple" headingLevel={2} defaultValue="details">
            <AccordionItem value="details">
              <AccordionTrigger>Details</AccordionTrigger>
              <AccordionContent>
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3">
                  <dt>Material</dt><dd>{item.material}</dd>
                  {item.size&&<><dt>Size</dt><dd>{item.size}</dd></>}
                  {!!item.tags.length&&<><dt>Occasion</dt><dd>{item.tags.join(", ")}</dd></>}
                </dl>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="delivery">
              <AccordionTrigger>Delivery and cancellation</AccordionTrigger>
              <AccordionContent className="space-y-2">
                <p>Delivery estimates by PIN code are unavailable in this preview.</p>
                <p>
                  <Link className="underline underline-offset-4" href="/shop/info/shipping">Shipping</Link>
                  {" · "}
                  <Link className="underline underline-offset-4" href="/shop/info/returns">Cancellations and refunds</Link>
                </p>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="care">
              <AccordionTrigger>Jewellery care</AccordionTrigger>
              <AccordionContent>
                <Link className="underline underline-offset-4" href="/shop/info/care">Jewellery care</Link>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </article>
      {!!related.length&&<section className="sj-piece-related" aria-labelledby="piece-related-title">
        <h2 id="piece-related-title">You may also like</h2><Cards items={related}/>
      </section>}
    </div>
  </Frame>;
}
