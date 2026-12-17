import Link from "next/link";
import { owner } from "@/server/catalogue";
import { object } from "@/server/orders";
import { retryMail } from "./actions";

export const dynamic="force-dynamic";

function when(value:unknown){
  return new Date(String(value)).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"});
}

export default async function MailReview({searchParams}:{searchParams:Promise<{status?:string}>}){
  const api=await owner();
  const {data,error}=await api.rpc("mail_review",{target:null});
  if(error || !data) return <p role="alert">Unable to check email delivery.</p>;
  const {status}=await searchParams;
  const {items,usage}=object(data);
  const counts=object(usage);
  const queue=Array.isArray(items)?items.map(object):[];
  const enabled=process.env.APP_ENV==="staging" && process.env.MAIL_SENDING_ENABLED==="true";
  return <>
    <h1 className="text-4xl">Email delivery</h1>
    <p>{enabled?"Controlled staging recipients only.":"Commerce sending is paused."} Check Resend for delivery,
      bounces and suppressions. Acceptance alone does not prove delivery.</p>
    {status==="queued" && <p role="status">Retry queued.</p>}
    {status==="reauth" && <p role="alert">Verify your authenticator in <Link className="underline" href="/account">My account</Link> and retry within five minutes.</p>}
    {status==="blocked" && <p role="alert">Retry blocked. Check the current status.</p>}
    <section className="rounded-lg border p-4 font-sans text-sm">
      <h2 className="text-lg">Shared sending limits</h2>
      {counts.at ? <p>Last reported {when(counts.at)} IST · Daily {String(counts.daily??"unknown")} · Monthly {String(counts.monthly??"unknown")}</p>
        : <p>Usage unavailable. Check the provider dashboard before sending.</p>}
      {(Number(counts.daily)>=80 || Number(counts.monthly)>=2400) &&
        <p role="alert">High email usage. Preserve capacity for sign-in and recovery.</p>}
    </section>
    <h2 className="text-2xl">Pending and exception messages</h2>
    <p>Showing up to 100 items. Check provider logs before retrying. Never replay an uncertain or suppressed message manually.</p>
    {!queue.length && <p>No outstanding messages.</p>}
    <ul className="space-y-4">{queue.map(row=><li key={String(row.id)} className="space-y-2 rounded-lg border p-4 font-sans text-sm">
      <h3 className="text-lg">{String(row.template)} · {String(row.state)}</h3>
      {row.overdue===true && <p role="alert">Payment review notice overdue. Investigate now.</p>}
      <p>{when(row.created_at)} IST · Attempts {Number(row.attempts)} · {String(row.issue??"Awaiting processing").replaceAll("_"," ")}</p>
      {typeof row.order_id==="string" && <Link className="underline" href={"/admin/orders/"+row.order_id}>Order {row.order_id.slice(0,8)}</Link>}
      {row.retryable===true && <form action={retryMail} className="grid gap-3">
        <input type="hidden" name="target" value={String(row.id)}/>
        <label><input className="inline! w-auto!" type="checkbox" name="checked" value="yes" required/> Provider logs confirm no acceptance. I corrected the cause.</label>
        <button>Queue safe retry</button>
      </form>}
    </li>)}</ul>
  </>;
}
