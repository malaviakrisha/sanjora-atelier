import Link from "next/link";

import {StoreHome} from "@/features/catalogue/home";
import type {Query} from "@/lib/validation/discovery";

export const dynamic="force-dynamic";

export default async function Home({searchParams}:{searchParams:Promise<Query>}) {
  if(process.env.APP_ENV==="local" && process.env.SUPABASE_URL)
    return <StoreHome modern={(await searchParams).direction==="silver"}/>;

  return (
    <main className="grid min-h-svh place-items-center p-5 text-center">
      <div className="flex min-h-[calc(100svh-2.5rem)] w-full flex-col items-center justify-center border border-[#bc966e]/50 px-4 py-12">
        <svg aria-hidden="true" width="84" height="94" viewBox="0 0 84 94" fill="none" stroke="#996a3b">
          <ellipse cx="42" cy="44" rx="27" ry="38" />
          <ellipse cx="42" cy="44" rx="22" ry="35" transform="rotate(35 42 44)" />
          <ellipse cx="42" cy="44" rx="22" ry="35" transform="rotate(-35 42 44)" />
          <path d="M42 25Q44 42 55 44Q44 46 42 63Q40 46 29 44Q40 42 42 25Z" fill="#996a3b" />
          <circle cx="42" cy="86" r="3" fill="#996a3b" />
        </svg>
        <h1 className="mt-8 text-[clamp(3rem,10vw,7rem)] leading-none tracking-tight">
          Sanjora
          <span className="mt-4 block pl-[0.5em] font-sans text-base tracking-[0.5em] uppercase">Atelier</span>
        </h1>
        <p className="mt-12 text-xl italic">Opening soon</p>
        <Link className="mt-6 border-b border-current font-sans text-sm" href="/auth/signin">Sign in</Link>
      </div>
    </main>
  );
}
