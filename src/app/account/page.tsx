import Link from "next/link";
import { redirect } from "next/navigation";
import { authClient, settings, verified } from "@/server/auth/client";
import { saveProfile, signOut } from "@/server/auth/actions";
import { AddFactor, VerifyFactor } from "./factor";

export const dynamic = "force-dynamic";

export default async function Account({searchParams}:{searchParams:Promise<{status?:string}>}) {
  if (!settings()) redirect("/auth/signin");
  const client = await authClient();
  const user = await verified(client);
  if (!user) redirect("/auth/signin");
  const api = client.schema("api");
  const [profile,owner,factors] = await Promise.all([
    api.rpc("my_profile").maybeSingle<{full_name:string;phone:string|null}>(),
    api.rpc("owner_access"), client.auth.mfa.listFactors(),
  ]);
  const {status} = await searchParams;
  return <main className="mx-auto max-w-lg px-6 py-12">
    <Link href="/">Sanjora Atelier</Link>
    <h1 className="my-5 text-4xl">My account</h1>
    <p className="break-all">{user.email}</p>
    <p className="mt-4"><Link href="/account/orders" className="underline">My orders</Link></p>
    {status==="saved" && <p role="status">Profile saved.</p>}
    {status==="verified" && <p role="status">Authenticator verified.</p>}
    {(status==="error" || profile.error || factors.error) && <p role="alert">Unable to complete the request. Please try again.</p>}
    {!profile.error && <form action={saveProfile} className="my-6 grid gap-4">
      <label>Full name<input name="name" autoComplete="name" required maxLength={100} defaultValue={profile.data?.full_name} /></label>
      <label>Phone including country code (optional)<input name="phone" type="tel" autoComplete="tel" defaultValue={profile.data?.phone??""} /></label>
      <button>Save profile</button>
    </form>}
    <p className="my-6"><Link className="underline" href="/account/addresses">Delivery addresses</Link></p>
    <section className="my-8 border-y border-[#bc966e]/60 py-6">
      <h2 className="text-2xl">Account security</h2>
      {owner.data === true && <Link className="underline" href="/admin">Owner access</Link>}
      {factors.data?.totp.map(f => <VerifyFactor key={f.id} id={f.id} label={f.friendly_name??"Authenticator"} />)}
      {!factors.error && <AddFactor />}
    </section>
    <form action={signOut}><button>Sign out everywhere</button></form>
  </main>;
}
