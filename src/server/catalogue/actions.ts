"use server";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {catalogue,owner} from "./index";
import {encode} from "../media/encode";
import {stage,publish} from "../media/storage";

const fields=["name","slug","description","material","size_spec","tags","price","claim_text","hsn"];
const allowed:Record<string,string[]>={
  save:[...fields,"opening","groups"],group:["label","visible"],adjust:["event","units","reason"],
  stage:["file","caption"],publish:["approved"],archive:[],
};
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
export async function change(action:string,form:FormData) {
  if(!process.env.APP_ORIGIN || (await headers()).get("origin")!==process.env.APP_ORIGIN) throw Error("Invalid origin");
  const api=await owner();
  const target=action==="group"?"/admin/categories":"/admin/products";
  const read=(key:string)=>{
    const value=form.get(key);
    if(value===null) return "";
    if(typeof value!=="string") throw Error("field");
    return value.trim();
  };
  const integer=(key:string)=>{
    const value=read(key);
    if(!/^-?\d{1,10}$/.test(value)) throw Error("number");
    return Number(value);
  };
  let selected="";
  let notice="saved";
  try {
    if(!Object.hasOwn(allowed,action)) throw Error("action");
    for(const key of form.keys()) {
      if(key.startsWith("$ACTION_")) continue;
      if(!["item","revision",...allowed[action]].includes(key) || (key!=="groups"&&form.getAll(key).length!==1))
        throw Error("field");
    }
    const item=read("item")||null;
    const revision=read("revision")||null;
    if(item && !uuid.test(item)) throw Error("item");
    if(item && action!=="group") selected=item;
    if(action==="save") {
      const details=Object.fromEntries(fields.map(key=>[key,read(key)]));
      const groups=form.getAll("groups");
      if(!groups.every(v=>typeof v==="string" && uuid.test(v))) throw Error("group");
      const {error,data}=await api.rpc("save_product",{item,revision,details,groups,opening:item?null:integer("opening")});
      if(error||typeof data!=="string"||!uuid.test(data)) throw Error("save");
      selected=data;
    } else if(!item) throw Error("missing");
    else if(action==="group"){
      const {error}=await api.rpc("save_category",{group_id:item,label:read("label"),visible:read("visible")==="on"});
      if(error) throw Error("group");
    } else if(action==="adjust"){
      const {error}=await api.rpc("adjust_stock",{item,revision,event:read("event"),units:integer("units"),reason:read("reason")});
      if(error) throw Error("stock");
    } else {
      let path:string|null=null;
      const approved=read("approved")==="on";
      if(action!=="archive"){
        if((await api.rpc("media_slot")).data!==true) throw Error("limit");
        const state=await catalogue(api);
        const current=state.items.find(p=>p.id===item&&p.updated_at===revision);
        if(!current) throw Error("stale");
        if(action==="stage"){
          const file=form.get("file");
          if(!(file instanceof File)||!read("caption")) throw Error("file");
          path=await stage(item,await encode(file));
        } else {
          if(!approved||!current.image||process.env.APP_ENV!=="local" ||
            !state.groups.some(g=>g.published&&g.kind==="category"&&current.groups.includes(g.id))) throw Error("approval");
          path=current.image;
          await publish(item,path);
        }
      }
      const {error}=await api.rpc("product_state",{item,revision,action,path,caption:read("caption")||null,approved});
      if(error) throw Error("state");
    }
  } catch {
    notice=action+"-"+crypto.randomUUID();
    console.warn("Catalogue request failed",notice);
  }
  if(target==="/admin/categories") revalidatePath(target);
  revalidatePath("/admin/products");
  revalidatePath("/");
  redirect(target+"?notice="+encodeURIComponent(notice)+(selected?"&id="+selected:""));
}
