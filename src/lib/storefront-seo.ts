// Discovery stays disabled until publication is separately approved. The local
// canonical and Product data make it possible to rehearse the published shape.
export const previewRobots = {index:false,follow:false};

export function storefrontUrl(path:string, origin=process.env.APP_ORIGIN){
  const base=origin && URL.parse(origin);
  if(!base || origin!==base.origin || !["https:","http:"].includes(base.protocol)
    || !/^\/(?:shop(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*)?$/.test(path)) return undefined;
  return new URL(path,base).href;
}

export function previewMetadata(path:string,title:string,description?:string){
  const canonical=storefrontUrl(path);
  return {title,description,robots:previewRobots,
    ...(canonical?{alternates:{canonical}}:{})};
}

type ProductDetails={slug:string;name:string;description:string;price:number;available:number};
export function productStructuredData(item:ProductDetails, origin=process.env.APP_ORIGIN){
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)
    || !Number.isSafeInteger(item.price) || item.price<=0
    || !Number.isSafeInteger(item.available) || item.available<0) return undefined;
  const url=storefrontUrl("/shop/product/"+item.slug,origin);
  const image=storefrontUrl("/shop/photo/"+item.slug,origin);
  if(!url||!image) return undefined;
  const price=String(Math.floor(item.price/100))+"."+String(item.price%100).padStart(2,"0");
  return {"@context":"https://schema.org","@type":"Product",url,image,
    name:item.name,description:item.description,
    offers:{"@type":"Offer",url,price,priceCurrency:"INR",
      availability:"https://schema.org/"+(item.available>0?"InStock":"OutOfStock")}};
}

export function serializeStructuredData(value:unknown){
  // Prevent merchant content from closing the raw-text script element.
  return JSON.stringify(value).replace(/</g,"\\u003c");
}
