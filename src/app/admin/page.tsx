import Link from "next/link";
import {owner} from "@/server/catalogue";

export const dynamic="force-dynamic";
export default async function Administration(){
  await owner();
  return <>
    <p>Owner access verified</p>
    <h1 className="text-4xl">Catalogue administration</h1>
    <div className="grid gap-4 sm:grid-cols-2">
      <Link className="rounded-lg border p-6 text-xl" href="/admin/mail">Email delivery</Link>
      <Link className="rounded-lg border p-6 text-xl" href="/admin/orders">Orders and fulfilment</Link>
      <Link className="rounded-lg border p-6 text-xl" href="/admin/payments">Payment reviews</Link>
      <Link className="rounded-lg border p-6 text-xl" href="/admin/products">Products and inventory</Link>
      <Link className="rounded-lg border p-6 text-xl" href="/admin/categories">Categories and collections</Link>
    </div>
  </>;
}
