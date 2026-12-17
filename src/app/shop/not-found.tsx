import Link from "next/link";
import {Frame} from "@/features/catalogue/store";

export default function Unavailable(){
  return <Frame>
    <section className="mx-auto max-w-2xl border border-current/15 bg-white/50 px-5 py-12 text-center sm:px-12 sm:py-16">
      <p className="mb-4 font-sans text-xs font-medium uppercase tracking-[.18em]">Sanjora Atelier</p>
      <h1 className="text-3xl tracking-tight sm:text-5xl">This page is unavailable</h1>
      <p className="mx-auto mt-4 max-w-sm text-base leading-relaxed">The page may have moved. You can still see what is available in the catalogue.</p>
      <Link href="/shop" className="mt-7 inline-flex min-h-12 items-center justify-center bg-[#522c36] px-5 py-3 font-sans text-sm text-white hover:bg-[#713d4b]">Browse available jewellery</Link>
    </section>
  </Frame>;
}
