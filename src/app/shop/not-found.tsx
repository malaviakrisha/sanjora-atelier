import Link from "next/link";
import {Frame} from "@/features/catalogue/store";
export default function Unavailable(){
  return <Frame><h1 className="text-3xl">This page is unavailable</h1>
    <Link href="/shop" className="underline">Browse available jewellery</Link></Frame>;
}
