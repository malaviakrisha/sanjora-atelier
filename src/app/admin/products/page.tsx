import Link from "next/link";
import Image from "next/image";
import {catalogue,owner,type Item} from "@/server/catalogue";
import {change} from "@/server/catalogue/actions";
import {Submit} from "../controls";
import {Notice} from "../notice";

function Version({item}:{item:Item}){
  return <><input type="hidden" name="item" value={item.id}/><input type="hidden" name="revision" value={item.updated_at}/></>;
}
const panel="space-y-4 rounded-lg border border-[#dbcac2] bg-white/60 p-5";
const check="flex min-h-11 items-center gap-3 [&_input]:size-5! [&_input]:mt-0!";
export default async function Products({searchParams}:{searchParams:Promise<{notice?:string;id?:string}>}){
  const {groups,items,moves,history}=await catalogue(await owner());
  const {notice,id}=await searchParams;
  const p=items.find(product=>product.id===id);
  return <>
    <div className="flex items-center justify-between">
      <h1 className="text-3xl">Products</h1>
      <Link className="rounded-md border px-4 py-3" href="/admin/products">New listing</Link>
    </div>
    <Notice value={notice}/>
    <div className="grid items-start gap-6 md:grid-cols-[15rem_1fr]">
      <aside className="max-h-96 overflow-auto">
        {!items.length&&<p>No listings yet</p>}
        {items.map(i=><Link key={i.id} href={"/admin/products?id="+i.id} aria-current={p===i?"page":undefined}
          className="block break-words border-b border-[#dbcac2] p-3 aria-current:bg-white">
          {i.name}<span className="mt-1 block font-sans text-xs">{i.size_spec} · {i.stock} on hand · {i.published?"Published":"Private"}</span>
        </Link>)}
      </aside>
      <div className="min-w-0 space-y-5" key={p?p.updated_at+p.stockRevision:"new"}>
        <form action={change.bind(null,"save")} className={panel}>
          <h2 className="font-serif text-2xl">{p?"Edit listing":"New listing"}</h2>
          <p>Use a separate listing for each finish and fixed size. Saving changes makes this listing private.</p>
          {p&&<Version item={p}/>}
          <div className="grid gap-4 sm:grid-cols-2">
            <label>Name<input required name="name" maxLength={512} defaultValue={p?.name}/></label>
            <label>Slug<input required name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={512} defaultValue={p?.slug}/></label>
            <label>Material and finish<input required name="material" maxLength={512} defaultValue={p?.material}/></label>
            <label>Size or adjustable fit<input name="size_spec" defaultValue={p?.size_spec??""}/></label>
            <label>MRP in paise, including GST<input type="number" min="1" required name="price" defaultValue={p?.price_paise}/></label>
            {!p&&<label>Opening stock<input type="number" min="0" required name="opening"/></label>}
            <label>Occasions, comma separated<input name="tags" defaultValue={p?.occasion_tags.join(", ")}/></label>
            <label>Confirmed HSN, if available<input name="hsn" inputMode="numeric" defaultValue={p?.hsn??""}/></label>
          </div>
          <label className="block">Description<textarea name="description" required maxLength={10000} defaultValue={p?.description}
            className="mt-2 block w-full rounded-md border bg-white p-3" rows={4}/></label>
          <label className="block">Substantiated claim, if approved<input name="claim_text" defaultValue={p?.claim_text??""}/></label>
          {["category","collection"].map(kind=><fieldset key={kind}>
            <legend className="font-semibold">{kind==="category"?"Main categories":"Collections"}</legend>
            <div className="grid sm:grid-cols-2">{groups.filter(g=>g.kind===kind).map(g=>
              <label className={check} key={g.id}><input type="checkbox" name="groups" value={g.id}
                defaultChecked={p?.groups.includes(g.id)}/>{g.name}{!g.published&&" (hidden)"}</label>)}</div>
          </fieldset>)}
          <Submit label="Save draft"/>
        </form>
        {p&&<>
          <section className={panel}>
            <h2 className="text-2xl">Product image</h2>
            {p.image&&<Image unoptimized src={"/admin/products/photo?path="+encodeURIComponent(p.image)}
              width={480} height={480} alt={p.alt??""} className="max-h-80 w-auto object-contain"/>}
            <form action={change.bind(null,"stage")} className="space-y-4">
              <Version item={p}/>
              <label className="block">JPEG, PNG or WebP up to 900 KB, 12 MP and 6000 px per side
                <input required name="file" type="file" accept="image/jpeg,image/png,image/webp"/></label>
              <label className="block">Image description<input required name="caption" maxLength={512}/></label>
              <Submit label="Stage image and make private"/>
            </form>
            {p.image&&!p.published&&<form action={change.bind(null,"publish")} className="space-y-3">
              <Version item={p}/>
              <p>Review the saved listing before publishing. Public images may remain cached after archiving.</p>
              <label className={check}><input required type="checkbox" name="approved"/>I checked the saved details, claims, rights and photo mapping for this test listing.</label>
              <Submit label="Publish test listing"/>
            </form>}
            {p.published&&<form action={change.bind(null,"archive")}><Version item={p}/><Submit label="Archive listing"/></form>}
          </section>
          <section className={panel}>
            <h2 className="text-2xl">Inventory</h2>
            <p>{p.stock} on hand · {p.held} reserved · {p.stock-p.held} available</p>
            <form action={change.bind(null,"adjust")} className="space-y-4">
              <input type="hidden" name="item" value={p.id}/>
              <input type="hidden" name="revision" value={p.stockRevision}/>
              <input type="hidden" name="event" value={crypto.randomUUID()}/>
              <label className="block">Approved change in units, positive or negative<input name="units" type="number" required/></label>
              <label className="block">Reason<select className="ml-3 rounded border bg-white p-3" name="reason" required defaultValue="">
                <option value="" disabled>Choose reason</option>
                {["received","damage","correction","return"].map(v=><option key={v}>{v}</option>)}
              </select></label>
              <Submit label="Adjust stock"/>
            </form>
            {moves.filter(m=>m.target===p.id).map(m=><p className="break-all font-sans text-sm" key={m.event}>
              {m.reason??m.kind} · {m.delta>0?"+":""}{m.delta} → {m.balance} · {m.event}</p>)}
          </section>
          <details className={panel}><summary>Change history</summary>
            {history.filter(h=>h.target===p.id).map(h=><div className="break-all font-sans text-sm" key={h.event}>
              <strong>{h.operation}</strong> · {h.at}<br/>{h.event}<br/>{h.summary&&typeof h.summary==="object"?<dl className="mt-2 grid grid-cols-[7rem_1fr] gap-1">
                {Object.entries(h.summary).filter(([name,value])=>value!==null&&name!=="revision").map(([name,value])=>
                  <div key={name} className="contents"><dt>{name==="pricePaise"?"MRP (paise)":name}</dt>
                    <dd>{Array.isArray(value)?value.map(v=>groups.find(g=>g.id===v)?.name??String(v)).join(", "):String(value)}</dd></div>)}
              </dl>:null}</div>)}
          </details>
        </>}
      </div>
    </div>
  </>;
}
