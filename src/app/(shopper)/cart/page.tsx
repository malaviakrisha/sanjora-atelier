import type {Metadata} from "next";
import {CartView} from "@/features/cart/cart-view";
import {buyer,cart} from "@/server/checkout";

export const metadata:Metadata={title:"Cart | Sanjora Atelier",robots:{index:false}};

export default async function CartPage(){
  const client=await buyer();
  const initial=client?await cart(client):null;
  return <CartView signedIn={!!client} initial={initial?.lines??[]}/>;
}
