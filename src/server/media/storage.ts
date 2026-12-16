import "server-only";
import { createClient } from "@supabase/supabase-js";
import { settings } from "../auth/client";

function bucket(publicCopy=false) {
  const config=settings();
  const key=process.env.SUPABASE_SECRET_KEY;
  if (!config || !key) throw Error("Storage unavailable");
  return createClient(config.url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}})
    .storage.from(publicCopy?"atelier-public":"atelier-stage");
}

export async function stage(item:string,bytes:Buffer) {
  const path="products/"+item+"/"+crypto.randomUUID()+".webp";
  const {error}=await bucket().upload(path,bytes,{contentType:"image/webp"});
  if(error) throw Error("Staging failed");
  return path;
}

export async function preview(item:string,path:string) {
  if(!/^products\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.webp$/.test(path) || path.split("/")[1]!==item)
    throw Error("Invalid image");
  const {data}=await bucket().download(path);
  if(!data || data.size>1048576) throw Error("Image unavailable");
  return data;
}

export async function publish(item:string,path:string) {
  const bytes=await preview(item,path);
  const {error}=await bucket(true).upload(path,bytes,{contentType:"image/webp"});
  if(error) {
    // A previous publish may already have written this immutable path.
    const copy=await bucket(true).download(path);
    if(!copy.data || !Buffer.from(await bytes.arrayBuffer()).equals(Buffer.from(await copy.data.arrayBuffer())))
      throw Error("Publication failed");
  }
}
