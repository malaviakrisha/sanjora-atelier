import { OrdersView } from "@/features/orders/views";

export const dynamic = "force-dynamic";

export default async function Page({params, searchParams}:{
  params:Promise<{id:string}>; searchParams:Promise<{status?:string}>;
}) {
  return <main><OrdersView staff={false} id={(await params).id} status={(await searchParams).status}/></main>;
}
