import Link from "next/link";
import styles from "@/features/catalogue/jewellery.module.css";
import {notFound} from "next/navigation";
import {Accordion,AccordionContent,AccordionItem,AccordionTrigger} from "@/components/lightswind/accordion";
import {Lens} from "@/components/lightswind/lens";
import {CatalogueBreadcrumb} from "@/features/catalogue/breadcrumb";
import {product} from "@/server/store";
import {Frame,money,Photo,Stock} from "@/features/catalogue/store";
import {Refresh} from "@/features/catalogue/refresh";
import {AddToCart} from "@/features/cart/add-to-cart";
import {previewMetadata,productStructuredData,serializeStructuredData} from "@/lib/storefront-seo";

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
  const structuredData=productStructuredData(item);
  return <Frame>
    {structuredData&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:serializeStructuredData(structuredData)}}/>}
    <Refresh/>
    <div className={styles.detail}>
    <CatalogueBreadcrumb current={item.name}/>
    <article className={styles.piece}>
      <Lens className={styles.gallery} zoom={2.5} size={144}><Photo item={item} priority/></Lens>
      <div className={styles.about}>
        <h1>{item.name}</h1>
        <div className={styles.purchase} data-sold-out={item.available===0||undefined}>
          <p>{money(item.price)} <span className="font-sans text-sm">including GST</span></p>
          <Stock count={item.available}/>
        </div>
        <div className={styles.action}><AddToCart id={item.id} available={item.available}/></div>
        <p className={styles.description}>{item.description}</p>
        {item.claim&&<p>{item.claim}</p>}
        <Accordion type="multiple" headingLevel={2} defaultValue="details">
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
        </Accordion>
      </div>
    </article>
    </div>
  </Frame>;
}
