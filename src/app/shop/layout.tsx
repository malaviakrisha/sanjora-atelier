import {notFound} from "next/navigation";
import type {ReactNode} from "react";

export const dynamic="force-dynamic";

export default function ShopLayout({children}:{children:ReactNode}){
  if(process.env.APP_ENV!=="local") notFound();
  return children;
}
