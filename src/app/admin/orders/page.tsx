import { OrdersView } from "@/features/orders/views";

export const dynamic = "force-dynamic";

export default async function Page({searchParams}:{
  searchParams:Promise<{status?:string}>;
}) {
  return <OrdersView staff={true} status={(await searchParams).status}/>;
}
