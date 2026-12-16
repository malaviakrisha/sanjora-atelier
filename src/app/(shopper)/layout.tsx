import {notFound} from "next/navigation";
import type {ReactNode} from "react";
import {Frame} from "@/features/catalogue/store";

export const dynamic="force-dynamic";

// Same local-preview boundary as the catalogue. Hosted checkout needs B1, B2 and release approval.
export default function ShopperLayout({children}:{children:ReactNode}){
  if(process.env.APP_ENV!=="local") notFound();
  return <Frame>{children}</Frame>;
}
