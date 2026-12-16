import Link from "next/link";
import { notFound } from "next/navigation";
import { identify } from "@/server/auth/actions";
import { settings } from "@/server/auth/client";

const titles = new Map([
  ["signin","Welcome back"], ["register","Create an account"],
  ["confirm","Confirm your email"], ["resend","Get a new code"],
  ["recover","Forgot your password?"], ["reset","Choose a new password"],
]);
const labels = new Map([
  ["signin","Sign in"], ["register","Create account"], ["confirm","Confirm email"],
  ["resend","Resend code"], ["recover","Send reset code"], ["reset","Reset password"],
]);
type Props = { params: Promise<{mode:string}>; searchParams:Promise<{status?:string}> };

export default async function Auth({params,searchParams}: Props) {
  const { mode } = await params;
  const { status } = await searchParams;
  if (!titles.has(mode)) notFound();
  const code = mode==="reset" || mode==="confirm";
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-6 py-12">
      <Link href="/" className="text-center text-3xl">Sanjora <span className="font-sans text-xs uppercase tracking-[.3em]">Atelier</span></Link>
      <section className="mt-10 rounded-xl border border-[#bc966e]/50 bg-white/65 p-7">
        <h1 className="text-3xl">{titles.get(mode)}</h1>
        {!settings() ? <p role="status" className="mt-4">Account access is currently unavailable.</p> :
          <form action={identify.bind(null,mode)} className="mt-6 grid gap-5 font-sans text-sm">
            {status==="error" && <p role="alert">We couldn’t complete that request. Check your details or request a new code.</p>}
            {status==="sent" && <p role="status">If eligible, you’ll receive a code by email. It expires in 10 minutes.</p>}
            {status==="changed" && <p role="status">Password changed. Sign in again.</p>}
            <label>Email<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
            {code && <label>Email code<input name="code" inputMode="numeric" pattern="[0-9]{8}" maxLength={8} required autoComplete="one-time-code" /></label>}
            {["signin","register","reset"].includes(mode) && <label>
              {mode==="reset" ? "New password" : "Password"}
              <input type="password" name="password" autoComplete={mode==="signin"?"current-password":"new-password"} required minLength={mode==="signin"?1:12} maxLength={72} />
              {mode!=="signin" && <span className="mt-2 block text-xs">At least 12 characters, up to 72 bytes.</span>}
            </label>}
            <button>{labels.get(mode)}</button>
          </form>}
        <nav className="mt-6 flex flex-wrap justify-between gap-4 text-sm underline underline-offset-4">
          {mode!=="signin" && <Link href="/auth/signin">Sign in</Link>}
          {mode==="signin" && <><Link href="/auth/register">Create account</Link><Link href="/auth/recover">Forgot password?</Link></>}
          {code && <Link href={mode==="reset"?"/auth/recover":"/auth/resend"}>Request another code</Link>}
        </nav>
      </section>
    </main>
  );
}
