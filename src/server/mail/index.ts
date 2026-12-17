import "server-only";
import { createClient } from "@supabase/supabase-js";
import { settings } from "@/server/auth/client";
import { address, deliver } from "./delivery";

function addresses(raw:string|undefined) {
  return (raw??"").split(",").map(s=>s.trim()).filter(Boolean);
}

export async function maintainMail() {
  if(process.env.MAIL_SENDING_ENABLED!=="true") return "paused";
  const db=settings(),secret=process.env.SUPABASE_SECRET_KEY,key=process.env.RESEND_API_KEY;
  const from=process.env.MAIL_FROM,reply=process.env.MAIL_REPLY_TO,origin=process.env.APP_ORIGIN;
  const allowed=addresses(process.env.MAIL_TEST_RECIPIENTS);
  const suppressed=addresses(process.env.MAIL_SUPPRESSED_RECIPIENTS);
  const url=origin && URL.parse(origin);
  if(process.env.APP_ENV!=="staging" || !db || !secret || !key || !address(from) || !address(reply) ||
    !origin || !url || url.protocol!=="https:" || url.origin!==origin || !allowed.length ||
    !allowed.every(address) || !suppressed.every(address)) return "unavailable";

  const client=createClient(db.url,secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  async function queue(op:string,args:Record<string,unknown>):Promise<Record<string,unknown>> {
    const {data,error}=await client.schema("api").rpc("mail_worker",{op,args});
    if(error || !data || typeof data!=="object" || Array.isArray(data)) throw Error("Mail storage unavailable");
    return data;
  }
  const config={from,reply,origin,allowed:new Set(allowed),suppressed:new Set(suppressed.map(v=>v.toLowerCase()))};
  const send=(idempotency:string,body:string)=>fetch("https://api.resend.com/emails",{
    method:"POST",redirect:"error",cache:"no-store",body,signal:AbortSignal.timeout(8000),
    headers:{"Content-Type":"application/json","Authorization":"Bearer "+key,"Idempotency-Key":idempotency},
  });
  await queue("sweep",{});
  for(let n=0;n<3;n++){
    const job=await queue("claim",{});
    if(!job.id) break;
    const result=await deliver(job,config,queue,send);
    if(result.status==="retry" || result.status==="stale") break;
  }
  return "ok";
}
