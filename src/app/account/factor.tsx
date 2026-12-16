"use client";

import { useActionState } from "react";
import { challenge, enrol } from "@/server/auth/actions";

export function VerifyFactor({id,label}:{id:string;label:string}) {
  return <form action={challenge} className="mt-4 grid gap-3">
    <input type="hidden" name="factor" value={id} />
    <label>{label}<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required placeholder="6-digit code" /></label>
    <button>Verify authenticator</button>
  </form>;
}

export function AddFactor() {
  const [factor,action,pending] = useActionState(enrol,null);
  return factor ? <div className="mt-5">
    <p>Enter this private setup key in your authenticator. Never share it.</p>
    <code className="break-all">{factor.secret}</code>
    <VerifyFactor id={factor.id} label="New authenticator" />
  </div> : <form action={action} className="mt-5"><button disabled={pending}>Add authenticator</button></form>;
}
