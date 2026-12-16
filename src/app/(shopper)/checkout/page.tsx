import type {Metadata} from "next";
import Link from "next/link";
import {redirect} from "next/navigation";
import {CheckoutView} from "@/features/cart/checkout-view";
import {buyer,cart,myAddresses} from "@/server/checkout";
import { config } from "@/server/payments";

export const metadata:Metadata={title:"Checkout | Sanjora Atelier",robots:{index:false}};

export default async function CheckoutPage(){
  const client=await buyer();
  if(!client) redirect("/auth/signin");
  const [current,saved]=await Promise.all([cart(client),myAddresses(client)]);
  if(current.status!=="ok"||!saved) return <p role="alert" className="font-sans">
    Unable to load your cart or addresses. <Link className="underline underline-offset-4" href="/cart">Return to cart</Link></p>;
  return <CheckoutView addresses={saved} initial={current.lines} payments={!!config()}/>;
}
