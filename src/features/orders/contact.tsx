"use client";
import { useActionState } from "react";
import { viewContact } from "@/server/orders/actions";

export function Contact({order}:{order:string}) {
  const [details,action,busy] = useActionState(viewContact,"");
  return <form action={action}>
    <input type="hidden" name="order" value={order}/>
    <button disabled={busy}>View delivery contact (logged)</button>
    <p role="status" className="mt-2 wrap-anywhere">{details}</p>
  </form>;
}
