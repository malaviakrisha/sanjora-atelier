import {catalogue,owner} from "@/server/catalogue";
import {change} from "@/server/catalogue/actions";
import {Submit} from "../controls";
import {Notice} from "../notice";

export default async function Groups({searchParams}:{searchParams:Promise<{notice?:string}>}){
  const {groups,history}=await catalogue(await owner());
  return <>
    <h1 className="text-3xl">Categories and collections</h1>
    <p>Hiding a listing’s last visible main category removes it from public results. Showing it again restores eligible listings.</p>
    <Notice value={(await searchParams).notice}/>
    {["category","collection"].map(kind=><section key={kind}>
      <h2 className="my-4 text-xl">{kind==="category"?"Main categories":"Curated collections"}</h2>
      {groups.filter(g=>g.kind===kind).map(g=><form key={g.id} action={change.bind(null,"group")}
        className="grid items-center gap-4 border-t border-[#dbcac2] py-4 sm:grid-cols-[1fr_8rem_auto]">
        <input type="hidden" name="item" value={g.id}/>
        <label>{g.slug}<input name="label" readOnly={kind==="category"||g.slug==="under-999"} defaultValue={g.name} required maxLength={512}/></label>
        <label className="flex items-center gap-2"><input className="size-5! mt-0!" type="checkbox" name="visible" defaultChecked={g.published}/>Visible</label>
        <Submit label="Save group"/>
        <details className="sm:col-span-3"><summary>History</summary>
          {history.filter(h=>h.target===g.id).map(h=><p key={h.event}>{h.at} {JSON.stringify(h.summary)}</p>)}
        </details>
      </form>)}
    </section>)}
  </>;
}
