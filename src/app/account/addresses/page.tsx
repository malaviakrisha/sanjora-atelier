import type {Metadata} from "next";
import Link from "next/link";
import {redirect} from "next/navigation";
import {manageAddress} from "@/features/cart/actions";
import {STATES,type Address} from "@/lib/validation/checkout";
import {buyer,myAddresses} from "@/server/checkout";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Addresses | Sanjora Atelier",robots:{index:false}};

const notices:Record<string,string>={saved:"Address saved.",deleted:"Address deleted."};

function Fields({address}:{address?:Address}){
  return <>
    <input type="hidden" name="id" value={address?.id??""}/>
    <label>Recipient name<input name="recipient" autoComplete="name" required maxLength={100} defaultValue={address?.recipient}/></label>
    <label>Phone including country code<input name="phone" type="tel" autoComplete="tel" required pattern="\+[1-9][0-9]{7,14}"
      placeholder="+91…" defaultValue={address?.phone}/></label>
    <label>Address line 1<input name="line1" autoComplete="address-line1" required maxLength={200} defaultValue={address?.line1}/></label>
    <label>Address line 2 (optional)<input name="line2" autoComplete="address-line2" maxLength={200} defaultValue={address?.line2}/></label>
    <label>City<input name="city" autoComplete="address-level2" required maxLength={100} defaultValue={address?.city}/></label>
    <label>State or union territory
      <select name="state_code" required defaultValue={address?.state_code??""} autoComplete="address-level1"
        className="mt-2 block w-full rounded-md border border-[#af9389] bg-white p-3">
        <option value="" disabled>Choose</option>
        {STATES.map(s=><option key={s} value={s}>{s}</option>)}
      </select>
    </label>
    <label>PIN code<input name="pin" inputMode="numeric" autoComplete="postal-code" required pattern="[1-9][0-9]{5}" defaultValue={address?.pin}/></label>
  </>;
}

export default async function Addresses({searchParams}:{searchParams:Promise<{status?:string}>}){
  const client=await buyer();
  if(!client) redirect("/auth/signin");
  const [saved,profile]=await Promise.all([myAddresses(client),client.schema("api").rpc("my_profile").maybeSingle()]);
  const {status}=await searchParams;
  return <main className="mx-auto max-w-lg space-y-8 px-6 py-12">
    <Link href="/account">My account</Link>
    <h1 className="text-4xl">Addresses</h1>
    {status&&notices[status]&&<p role="status">{notices[status]}</p>}
    {(status==="error"||!saved)&&<p role="alert">Unable to save the address. Check each field and try again.</p>}
    {!profile.data&&<p role="alert">Save your name in <Link className="underline" href="/account">My account</Link> before adding addresses.</p>}
    {saved?.map(a=><details key={a.id} className="rounded-md border border-[#bc966e]/60 p-4">
      <summary className="cursor-pointer">{a.recipient}, {a.line1}, {a.city} {a.state_code} {a.pin}</summary>
      <form action={manageAddress} className="mt-4 grid gap-4"><Fields address={a}/><button name="intent" value="save">Save changes</button></form>
      <form action={manageAddress} className="mt-3"><input type="hidden" name="id" value={a.id}/>
        <button name="intent" value="delete" className="border border-current/30 bg-transparent text-inherit hover:bg-black/5">Delete address</button></form>
    </details>)}
    {(saved?.length??0)<20&&<section>
      <h2 className="mb-4 text-2xl">Add an address</h2>
      <form action={manageAddress} className="grid gap-4"><Fields/><button name="intent" value="save">Add address</button></form>
      <p className="mt-3 text-xs">Delivery is within India only. Past orders keep their own copy of the address.</p>
    </section>}
  </main>;
}
