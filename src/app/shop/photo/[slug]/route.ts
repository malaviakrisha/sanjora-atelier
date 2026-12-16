import {photo} from "@/server/store";

export async function GET(_:Request,{params}:RouteContext<"/shop/photo/[slug]">){
  return photo((await params).slug).catch(()=>new Response(null,{status:503}));
}
