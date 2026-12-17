// Pure delivery protocol. Credentials are held by the server transport only.
import { createHash } from "node:crypto";

type Row = Record<string, unknown>;
type Envelope = { from:string; reply:string; origin:string; allowed:Set<string>; suppressed:Set<string> };
type Queue = (op:string,args:Row)=>Promise<Row>;
type Transport = (key:string,body:string)=>Promise<Response>;

export function address(value:unknown): value is string {
  return typeof value==="string" && value.length<=254 && /^[A-Za-z0-9_+%-]+(?:\.[A-Za-z0-9_+%-]+)*@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(value);
}

const escapeHtml = (s:string) => s.replaceAll("&","&amp;").replaceAll("<","&lt;")
  .replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");

const copy:Record<string,[string,string]> = {
  confirmation:["Your order is confirmed","Thank you for shopping with Sanjora Atelier. We have received your payment and confirmed your order."],
  cancellation:["Your order was cancelled","Your order has been cancelled. You can check any refund updates in your account."],
  shipping:["Your order is out for delivery","Your parcel is on its way. You can follow its progress in your account."],
  delivery:["Your order was delivered","Your parcel has been marked delivered. Please reply if you have not received it."],
  review:["We are checking your payment","We are reviewing a payment on your order. Please check your account before trying to pay again."],
  payment_result:["Your payment status changed","Please check your order for the latest payment status."],
  dispute:["A payment needs attention","Please sign in to check the payment status. Reply if you need help."],
  security:["Review your account security","Please review your account security. If you do not recognise this activity, contact support."],
  account:["Your account was updated","Please sign in to check your account. Contact support if you did not make this change."],
};
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function render(job:Row,config:Envelope) {
  const {template,order,recipient,data} = job;
  if (typeof template!=="string" || !address(recipient)) return null;
  const account = template==="account" || template==="security";
  if (!account && (typeof order!=="string" || !uuid.test(order))) return null;
  let message = Object.hasOwn(copy,template) ? copy[template] : null;
  if (template==="refund" && data && typeof data==="object" && "stage" in data) {
    if (data.stage==="requested") message=["Your refund was requested","We have recorded your refund request. We will send an update when it is processed."];
    if (data.stage==="processed") message=["Your refund was processed","The payment provider has processed your refund. Your bank may take additional time to show it."];
  }
  // Never send a placeholder invoice or construct links from arbitrary event fields.
  if (!message) return null;
  const [subject,content] = message;
  const link = config.origin + (account ? "/account" : "/account/orders/"+order);
  const label = account ? "View account" : "View order "+String(order).slice(0,8);
  const text = [content,label+"\n"+link,"Sanjora Atelier"].join("\n\n");
  const html = "<h1>"+escapeHtml(subject)+"</h1><p>"+escapeHtml(content)+'</p><p><a href="'+
    escapeHtml(link)+'">'+escapeHtml(label)+"</a></p><p>Sanjora Atelier</p>";
  return JSON.stringify({from:config.from,to:recipient,reply_to:config.reply,subject,text,html});
}

function count(value:string|null) {
  return value && /^\d{1,9}$/.test(value) ? Number(value) : undefined;
}

export async function outcome(response:Response):Promise<Row> {
  const daily=count(response.headers.get("x-resend-daily-quota"));
  const monthly=count(response.headers.get("x-resend-monthly-quota"));
  const data:unknown=await response.json().catch(()=>null);
  const detail=data && typeof data==="object" ? data : {};
  const code="name" in detail ? detail.name : null;
  const status=response.status;
  const quota={daily,monthly};
  if(response.ok) {
    if("id" in detail && typeof detail.id==="string" && uuid.test(detail.id))
      return {...quota,reason:"accepted",provider:detail.id};
    return {...quota,reason:"timeout"};
  }
  if(code==="daily_quota_exceeded" || code==="monthly_quota_exceeded") return {...quota,reason:"quota"};
  if(status===429) return {...quota,reason:"throttled",retryAfter:count(response.headers.get("retry-after"))};
  if(status===409) return {...quota,reason:code==="concurrent_idempotent_requests"?"concurrent":"conflict"};
  if(status>=500 || status===408) return {...quota,reason:"outage"};
  if(status===401 || status===403) return {...quota,reason:"configuration"};
  return {...quota,reason:"rejected"};
}

export async function deliver(job:Row,config:Envelope,queue:Queue,send:Transport) {
  const {id,token,event,recipient} = job;
  const finish=(result:Row)=>queue("finish",{id,token,...result});
  if(!address(recipient) || typeof event!=="string" || !event) return finish({reason:"invalid"});
  if(!config.allowed.has(recipient)) return finish({reason:"unapproved"});
  if(config.suppressed.has(recipient.toLowerCase())) return finish({reason:"suppressed"});
  if(job.template==="invoice") return finish({reason:"invoice_pending"});
  const body=typeof job.body==="string" ? job.body : render(job,config);
  if(!body) return finish({reason:"invalid"});
  // A retry uses exactly the original bytes, even after template or sender changes.
  const saved:unknown=JSON.parse(body);
  if(!saved || typeof saved!=="object" || !("to" in saved) || saved.to!==recipient ||
    "cc" in saved || "bcc" in saved || !("from" in saved) || saved.from!==config.from ||
    !("reply_to" in saved) || saved.reply_to!==config.reply) return finish({reason:"configuration"});
  const ready=await queue("prepare",{id,token,body});
  if(ready.status!=="ready") return ready;
  const key="commerce/"+createHash("sha256").update(event).digest("hex");
  let result:Row;
  try { result=await outcome(await send(key,body)); }
  catch { result={reason:"timeout"}; }
  // A database failure here leaves the lease recoverable. Never change the key.
  return finish(result);
}
