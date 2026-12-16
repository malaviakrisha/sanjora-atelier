import "server-only";
import {notFound} from "next/navigation";
import {authClient,settings,verified} from "../auth/client";
import type {PrivateRows} from "@/types/database";

export async function owner() {
  if (!settings()) notFound();
  const client=await authClient();
  if (!await verified(client)) notFound();
  const api=client.schema("api");
  if ((await api.rpc("owner_access")).data!==true) notFound();
  return api;
}

type Group=Pick<PrivateRows["categories"],"id"|"kind"|"slug"|"name"|"published">;
export type Item=Omit<PrivateRows["products"],"created_at"|"updated_at"|"price_paise"> & {
  updated_at:string; price_paise:number; stock:number; held:number; stockRevision:string;
  groups:string[]; image:string|null; alt:string|null;
};
type Catalogue={
  groups:Group[]; items:Item[];
  history:{target:string;operation:string;at:string;event:string;summary:unknown}[];
  moves:{target:string;event:string;delta:number;balance:number;kind:string;reason:string|null}[];
};
function row(value:unknown):value is Record<string,unknown>{
  return !!value && typeof value==="object" && !Array.isArray(value);
}
function strings(value:unknown):value is string[]{
  return Array.isArray(value) && value.every(v=>typeof v==="string");
}
function valid(data:unknown):data is Catalogue {
  if(!row(data)) return false;
  const {groups,items,history,moves}=data;
  return Array.isArray(groups) && groups.every(g=>row(g)&&strings([g.id,g.slug,g.name,g.kind])&&typeof g.published==="boolean")
    && Array.isArray(items) && items.every(p=>row(p)&&strings([p.id,p.name,p.slug,p.description,p.material,p.updated_at,p.stockRevision])
      && strings(p.groups)&&strings(p.occasion_tags)&&typeof p.published==="boolean"
      && [p.stock,p.held,p.price_paise].every(Number.isSafeInteger)
      && [p.image,p.alt,p.hsn,p.claim_text,p.size_spec].every(v=>v===null||typeof v==="string"))
    && Array.isArray(history)&&history.every(h=>row(h)&&strings([h.target,h.at,h.event,h.operation]))
    && Array.isArray(moves)&&moves.every(m=>row(m)&&strings([m.target,m.kind,m.event])
      && (m.reason===null||typeof m.reason==="string") && Number.isInteger(m.delta)&&Number.isInteger(m.balance));
}
export async function catalogue(api:Awaited<ReturnType<typeof owner>>){
  const {data}=await api.rpc("catalogue");
  if(!valid(data)) throw Error("Catalogue unavailable");
  return data;
}
