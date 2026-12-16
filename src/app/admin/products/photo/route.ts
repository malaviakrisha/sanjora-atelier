import {catalogue,owner} from "@/server/catalogue";
import {preview} from "@/server/media/storage";

export async function GET(request:Request){
  const data=await catalogue(await owner());
  const path=new URL(request.url).searchParams.get("path");
  const item=data.items.find(p=>p.image===path);
  if(!path || !item) return new Response(null,{status:404});
  const body=await preview(item.id,path).catch(()=>null);
  return new Response(body,{status:body?200:404,headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store"}});
}
