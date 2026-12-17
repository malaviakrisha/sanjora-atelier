import { OrdersView } from "@/features/orders/views";

export const dynamic = "force-dynamic";

export default async function Page({searchParams}:{
  searchParams:Promise<{status?:string}>;
}) {
  return <main><OrdersView staff={false} status={(await searchParams).status}/></main>;
}
