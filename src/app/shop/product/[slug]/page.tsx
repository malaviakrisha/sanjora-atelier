import Link from "next/link";
import {notFound} from "next/navigation";
import {Accordion,AccordionContent,AccordionItem,AccordionTrigger} from "@/components/lightswind/accordion";
import {Lens} from "@/components/lightswind/lens";
import {CatalogueBreadcrumb} from "@/features/catalogue/breadcrumb";
import {product} from "@/server/store";
import {Frame,money,Photo,Stock} from "@/features/catalogue/store";
import {Refresh} from "@/features/catalogue/refresh";

export async function generateMetadata({params}:PageProps<"/shop/product/[slug]">){
  const {slug}=await params;
  const item=await product(slug);
  if(!item) notFound();
  return {title:item.name+" | Sanjora Atelier",description:item.description.slice(0,160),
    alternates:{canonical:process.env.APP_ORIGIN+"/shop/product/"+slug}};
}

export default async function Detail({params,searchParams}:PageProps<"/shop/product/[slug]">){
  const {slug}=await params;
  const item=await product(slug);
  if(!item) notFound();
  const modern=(await searchParams).direction==="silver";
  return <Frame modern={modern}>
    <Refresh/>
    <CatalogueBreadcrumb current={item.name}/>
    <article className="grid items-start gap-7 md:grid-cols-2 md:gap-12">
      <Lens zoom={2.5} size={144}><Photo item={item} priority/></Lens>
      <div className={modern?"space-y-6 md:order-first":"space-y-6"}>
        <h1 className="text-4xl tracking-tight md:text-5xl">{item.name}</h1>
        <p className="text-2xl">{money(item.price)} <span className="font-sans text-sm">including GST</span></p>
        <Stock count={item.available}/>
        <p className="whitespace-pre-line leading-relaxed">{item.description}</p>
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
  </Frame>;
}
