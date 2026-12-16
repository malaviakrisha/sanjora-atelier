import "server-only";
import {cache} from "react";
import {settings} from "@/server/auth/client";
import {slug, type filters} from "@/lib/validation/discovery";
import {cartLines, isUuid} from "@/lib/validation/checkout";

export type Group={slug:string;name:string;kind:"category"|"collection"};
export type Card={slug:string;name:string;material:string;size:string|null;price:number;
  available:number;alt:string;groups:string[]};
export type Product=Card & {id:string;image:string;tags:string[];description:string;claim:string|null};
export type Results={groups:Group[];items:Card[];total:number};

function row(v:unknown):v is Record<string,unknown>{
  return typeof v==="object" && v!==null && !Array.isArray(v);
}
function isSlug(v:unknown):v is string {return typeof v==="string"&&slug(v);}
function isCard(v:unknown):v is Card {
  return row(v)&&isSlug(v.slug)&&typeof v.name==="string"&&typeof v.material==="string"
    && (v.size===null||typeof v.size==="string")&&typeof v.alt==="string"
    && typeof v.available==="number"&&Number.isSafeInteger(v.available)&&v.available>=0
    && typeof v.price==="number"&&Number.isSafeInteger(v.price)&&v.price>0
    && Array.isArray(v.groups)&&v.groups.every(isSlug);
}
function isGroup(v:unknown):v is Group {
  return row(v)&&isSlug(v.slug)&&typeof v.name==="string"&&(v.kind==="category"||v.kind==="collection");
}
function isProduct(v:unknown):v is Product {
  return row(v)&&isUuid(v.id)&&typeof v.description==="string"&&typeof v.image==="string"
    && /^products\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.webp$/.test(v.image)
    && (v.claim===null||typeof v.claim==="string")&&Array.isArray(v.tags)&&v.tags.every(t=>typeof t==="string")&&isCard(v);
}

// The store never forwards an account or owner session. The local gateway accepts
// the legacy signed anon key. Hosted publication still requires approval.
async function read(name:"discover"|"listings"|"public_slugs"|"cart_lookup",args:object):Promise<unknown>{
  const config=settings();
  if(!config || process.env.APP_ENV!=="local") throw Error("Store unavailable");
  const headers=new Headers({"Content-Type":"application/json","Content-Profile":"api",apikey:config.key});
  if(config.key.startsWith("eyJ")) headers.set("Authorization","Bearer "+config.key);
  const response=await fetch(config.url+"/rest/v1/rpc/"+name,{
    method:"POST",body:JSON.stringify(args),headers,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(6000)
  });
  if(!response.ok) throw Error("Catalogue unavailable");
  return response.json();
}

type Args=NonNullable<ReturnType<typeof filters>>["args"];
export async function discover(args:Partial<Args>={}):Promise<Results>{
  const data=await read("discover",args);
  if(!row(data)||!Array.isArray(data.groups)||!data.groups.every(isGroup)
    ||!Array.isArray(data.items)||data.items.length>12||!data.items.every(isCard)
    ||typeof data.total!=="number"||!Number.isSafeInteger(data.total)||data.total<0)
    throw Error("Invalid catalogue");
  return {groups:data.groups,items:data.items,total:data.total};
}

export const product=cache(async (id:string):Promise<Product|null>=>{
  if(!slug(id)) return null;
  const data=await read("listings",{listing_slug:id});
  if(Array.isArray(data)&&!data.length) return null;
  if(!Array.isArray(data)||data.length!==1||!isProduct(data[0])||data[0].slug!==id)
    throw Error("Invalid product");
  return data[0];
});

export async function publishedSlugs(){
  const slugs:string[]=[];
  while(slugs.length<49500){
    const data=await read("public_slugs",{after_slug:slugs.at(-1)??""});
    if(!Array.isArray(data)||data.length>500||!data.every(isSlug)) throw Error("Invalid sitemap");
    slugs.push(...data);
    if(data.length<500) return slugs;
  }
  throw Error("Split sitemap before adding more products");
}

export async function photo(id:string){
  const item=await product(id);
  const config=settings();
  if(!item||!config) return new Response(null,{status:404});
  const result=await fetch(config.url+"/storage/v1/object/public/atelier-public/"+item.image,
    {redirect:"error",cache:"no-store",signal:AbortSignal.timeout(6000)});
  if(!result.ok||result.headers.get("content-type")?.split(";")[0]!=="image/webp")
    return new Response(null,{status:404});
  return new Response(result.body,{headers:{"Content-Type":"image/webp","Cache-Control":"no-store",
    "X-Content-Type-Options":"nosniff"}});
}

// Guest carts are browser-only. This public read returns current price and availability.
export async function lookup(ids:string[]){
  if(ids.length>50||!ids.every(isUuid)) return null;
  return cartLines(await read("cart_lookup",{items:ids}));
}
