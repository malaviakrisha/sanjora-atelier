import Link from "next/link";
import type {ReactNode} from "react";
export const dynamic="force-dynamic";
export default function Layout({children}:{children:ReactNode}){
  return <div className="mx-auto min-h-screen max-w-5xl px-5 pb-16">
    <nav className="flex flex-wrap items-center gap-5 border-b border-[#d9c6bb] py-5 text-sm">
      <Link href="/admin" className="mr-auto text-xl">Sanjora Atelier</Link>
      <Link href="/admin/products">Products</Link><Link href="/admin/categories">Groups</Link><Link href="/account">Account</Link>
    </nav>
    <main className="space-y-6 pt-8">{children}</main>
  </div>;
}
