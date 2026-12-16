import { owner } from "@/server/catalogue";
import { record } from "@/server/payments/protocol";

export const dynamic = "force-dynamic";

export default async function Payments() {
  const api = await owner();
  const { data: items, error } = await api.rpc("payment_reviews");
  if (error) return <p role="alert">Unable to load payment reviews.</p>;
  return <>
    <h1 className="text-3xl">Payment reviews</h1>
    <p>Showing up to 100 open cases by deadline. Check disputes before dispatch.</p>
    <ul>{Array.isArray(items) ? items.map(record).map(item =>
      <li className="border-b py-3" key={String(item.kind) + String(item.provider_ref)}>
        <strong>{String(item.kind)}</strong> · {String(item.provider_ref)} · {String(item.order_id ?? "Order unmatched")}
        <p>Action due {new Date(String(item.next_action_at)).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p>
      </li>) : <li>No open cases.</li>}</ul>
  </>;
}
