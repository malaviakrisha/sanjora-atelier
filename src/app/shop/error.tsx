"use client";
import Link from "next/link";

export default function Failed({retry}:{retry:()=>void}){
  return <main className="grid min-h-svh place-items-center px-5 py-12">
    <section className="w-full max-w-xl border border-current/15 bg-white/50 px-5 py-12 text-center sm:px-12">
      <p className="mb-4 font-sans text-xs font-medium uppercase tracking-[.18em]">Sanjora Atelier</p>
      <h1 role="alert" className="text-3xl tracking-tight sm:text-5xl">The catalogue could not be loaded.</h1>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3 font-sans text-sm">
        <button type="button" onClick={retry} className="min-h-12">Try again</button>
        <Link href="/" className="inline-flex min-h-12 items-center border border-current/25 px-5 underline-offset-4 hover:underline">Return home</Link>
      </div>
    </section>
  </main>;
}
