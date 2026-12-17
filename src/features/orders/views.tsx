import Link from "next/link";
import { money } from "@/lib/money";
import { object, orders } from "@/server/orders";
import { updateOrder } from "@/server/orders/actions";
import { Contact } from "./contact";
import { OwnerContact } from "@/components/owner-contact";

const messages: Record<string,string> = {
  saved:"Order changes saved.", received:"Deletion request received for review. Your account remains active.",
  reauth:"Verify your authenticator again in My account before continuing.",
  cutoff:"Cancellation is closed. Contact support for assistance.", blocked:"This action is unavailable for the current order.",
  hold:"Shipment blocked. Review payment and dispute records.", error:"Unable to complete the request. Please try again.",
};
const labels: Record<string,string> = {
  awaiting_payment:"Awaiting payment", payment_review:"Payment under review", confirmed:"Confirmed",
  packed:"Ready to Ship", shipped:"Out for delivery", awb_recorded:"Tracking assigned",
  unshipped:"Awaiting fulfilment", returned:"Return received",
  submitting:"Being submitted", unknown:"Awaiting provider verification",
};
const label = (v:unknown) => labels[String(v)] ?? String(v).replaceAll("_"," ");
const date = (v:unknown) => new Date(String(v)).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"});
const rows = (value:unknown) => Array.isArray(value) ? value.map(object) : [];
const card = "rounded-xl border border-[#d9c6bb] bg-white/60 p-5 space-y-3";
type Props = {staff:boolean; id?:string; status?:string};

function Action({id,op,title,confirm}:{id?:string;op:string;title:string;confirm?:string}) {
  const form = <form action={updateOrder} className="my-3">
    {id && <input type="hidden" name="order" value={id}/>}
    <button name="op" value={op}>{title}</button>
  </form>;
  return confirm ? <details><summary className="cursor-pointer underline">{title}</summary>
    <p className="my-3">{confirm}</p>{form}</details> : form;
}

function Fulfilment({id,data}:{id:string;data:Record<string,unknown>}) {
  const stage = data.shipment;
  return <section className={card}>
    <h2 className="font-serif text-2xl">Fulfilment</h2>
    <p>Verify your authenticator in <Link className="underline" href="/account">My account</Link> within five minutes of an action.</p>
    <Contact order={id}/>
    {stage==="unshipped" && <Action id={id} op="processing" title="Start processing"/>}
    {stage==="processing" && <Action id={id} op="packed" title="Mark Ready to Ship"
      confirm="Confirm that packing is complete. This closes customer cancellation. Later requests go through return review."/>}
    {(stage==="packed" || stage==="awb_recorded") && <Action id={id} op="shipped" title="Start delivery"
      confirm="Confirm that the parcel is leaving for delivery. This queues a delivery update."/>}
    {stage==="shipped" && <>
      <Action id={id} op="delivered" title="Mark delivered" confirm="Confirm that the recipient has received the parcel."/>
      <Action id={id} op="returned" title="Record return receipt" confirm="Confirm physical warehouse receipt. Items remain unavailable pending inspection."/>
    </>}
    {stage==="returned" && data.inspected!==true && <Action id={id} op="restock" title="Restock inspected parcel"
      confirm="Confirm every item is present and suitable for resale after checking for wear and plating damage. Keep damaged or incomplete parcels on hold."/>}
    {data.inspected===true && <p>Inspected and restocked.</p>}
  </section>;
}

export async function OrdersView({staff,id,status}:Props) {
  const path = staff ? "/admin/orders" : "/account/orders";
  const data = await orders(id ? (staff?"inspect":"detail") : (staff?"manage":"list"),id??null);
  const notice = data.status==="error" ? "error" : status;
  const list = rows(data.orders);
  return <div className="mx-auto max-w-3xl space-y-5 px-4 py-8 font-sans text-sm leading-relaxed">
    <Link href={id?path:staff?"/admin":"/account"} className="underline">← {id?"All orders":staff?"Administration":"My account"}</Link>
    <h1 className="font-serif text-4xl">{id?"Order "+id.slice(0,8):staff?"Orders and fulfilment":"My orders"}</h1>
    {notice && Object.hasOwn(messages,notice) && <p role="status" className={card}>{messages[notice]}</p>}
    {data.status!=="error" && (!id ? <>
      {staff && <section className={card}>
        <h2 className="font-serif text-2xl">Checkout {data.paused?"paused":"open"}</h2>
        <p>Pausing stops new checkouts. Incoming payments continue to be recorded.</p>
        <Action op={data.paused?"resume":"pause"} title={data.paused?"Resume checkout":"Pause checkout"}/>
        <Link href="/admin/payments" className="underline">Payment reviews</Link>
      </section>}
      {!list.length ? <p className={card}>No orders yet.</p> : <p>Up to 100 recent orders · Times in IST</p>}
      {list.map(row=><Link key={String(row.id)} href={path+"/"+row.id} className={"block hover:border-current "+card}>
        <div className="flex flex-wrap justify-between gap-2"><strong>Order {String(row.id).slice(0,8)}</strong>
          <span>{money(Number(row.total_paise))}</span></div>
        <p>{date(row.created_at)} · {label(row.state)} {row.state==="confirmed" && "· "+label(row.shipment)}</p>
      </Link>)}
      {!staff && <Action op="erasure" title="Request account deletion"
        confirm="This submits a request for review. Orders, pending refunds and retention obligations must be checked before deletion."/>}
    </> : <>
      <section className={card}>
        <p>{date(data.created_at)} IST · <strong>{label(data.state)}</strong></p>
        {rows(data.items).map((item,i)=><p className="flex justify-between gap-3" key={i}>
          <span>{String(item.name)} × {Number(item.quantity)}</span><span>{money(Number(item.unit)*Number(item.quantity))}</span></p>)}
        <p>Delivery {money(Number(data.shipping))} · Rounding {money(Number(data.rounding))}</p>
        <p className="border-t pt-3 text-lg">Total {money(Number(data.total_paise))}</p>
        {data.state==="confirmed" && <p>Shipment · {label(data.shipment)}</p>}
        {typeof data.url==="string" && /^https:\/\/[a-z0-9.-]+\/[a-z0-9/_-]+$/i.test(data.url) &&
          <a className="block wrap-anywhere underline" referrerPolicy="no-referrer" href={data.url}>Track {String(data.carrier)} · {String(data.reference)}</a>}
        {rows(data.refunds).map((refund,i)=><p key={i}>Refund {money(Number(refund.amount))} · {label(refund.state)}</p>)}
        {!staff && data.cancellable===true && <Action op="cancel" id={id} title="Cancel whole order"
          confirm="All items will be cancelled. Any captured payment is eligible for a full refund including delivery. This cannot be undone."/>}
        {!staff && data.state==="confirmed" && !data.cancellable && <p>Cancellation closed at Ready to Ship. Contact support to request a return.</p>}
        {!staff && <OwnerContact/>}
      </section>
      {staff && data.state==="confirmed" && <Fulfilment id={id} data={data}/>}
      <section className={card}><h2 className="font-serif text-2xl">Order history</h2>
        <ol>{rows(data.timeline).map((row,i)=><li key={i} className="py-1">{date(row.at)} IST · {label(row.kind)} · {label(row.state)}</li>)}</ol>
      </section>
    </>)}
  </div>;
}
