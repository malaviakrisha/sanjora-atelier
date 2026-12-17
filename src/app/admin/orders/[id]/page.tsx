import { OrdersView } from "@/features/orders/views";

export const dynamic = "force-dynamic";

export default async function Page({params, searchParams}:{
  params:Promise<{id:string}>; searchParams:Promise<{status?:string}>;
}) {
  return <OrdersView staff={true} id={(await params).id} status={(await searchParams).status}/>;
}
