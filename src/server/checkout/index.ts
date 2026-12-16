import "server-only";
import { headers } from "next/headers";
import { authClient, settings, verified } from "@/server/auth/client";
import { addresses, cartLines, hold, quote, type BasketLine } from "@/lib/validation/checkout";

type Client = Awaited<ReturnType<typeof authClient>>;
type Result = { status: string; [key: string]: unknown };

export async function checkOrigin() {
  const request = await headers();
  if (!process.env.APP_ORIGIN || request.get("origin") !== process.env.APP_ORIGIN) {
    throw new Error("Invalid form origin");
  }
}

// The request-scoped client carries only this buyer's session. Every RPC checks the live
// session again in PostgreSQL, so a stale page or forged argument confers nothing.
export async function buyer(writable = false) {
  if (!settings()) return null;
  const client = await authClient(writable);
  const user = await verified(client);
  return user ? client : null;
}

async function call(client: Client, name: string, args: object): Promise<Result> {
  const { data, error } = await client.schema("api").rpc(name, args);
  if (error) {
    if (error.code === "42501") return { status: "signed_out" };
    if (error.code === "22023") return { status: "invalid" };
    if (error.code === "55P03" || error.code === "40P01") return { status: "busy" };
    console.error("checkout rpc failed", name, error.code);
    return { status: "error" };
  }
  return typeof data === "object" && data !== null && !Array.isArray(data) && typeof data.status === "string"
    ? data as Result : { status: "error" };
}

function withCart(result: Result) {
  const lines = cartLines(result.lines);
  return { status: lines ? result.status : "error", lines: lines ?? [],
    available: typeof result.available === "number" ? result.available : undefined,
    unknown: Array.isArray(result.unknown) ? result.unknown.length : 0 };
}

export async function cart(client: Client) {
  return withCart(await call(client, "my_cart", {}));
}

export async function setQuantity(client: Client, item: string, units: number) {
  return withCart(await call(client, "update_cart", { item, units }));
}

export async function merge(client: Client, mergeKey: string, lines: BasketLine[]) {
  return withCart(await call(client, "merge_cart", { merge_key: mergeKey, lines }));
}

export async function myAddresses(client: Client) {
  const { data, error } = await client.schema("api").rpc("my_addresses");
  return error ? null : addresses(data);
}

export async function saveAddress(client: Client, id: string | null, fields: Record<string, string>) {
  const { data, error } = await client.schema("api").rpc("save_address", { address_id: id, fields });
  return !error && typeof data === "string";
}

export async function deleteAddress(client: Client, id: string) {
  const { data, error } = await client.schema("api").rpc("delete_address", { address_id: id });
  return !error && data === true;
}

export async function priceBasket(client: Client, lines: BasketLine[], shippingId: string | null, billingId: string | null) {
  const result = await call(client, "quote_checkout", { lines, shipping_id: shippingId, billing_id: billingId });
  const parsed = quote(result);
  return parsed ? { status: "quoted", quote: parsed } : { status: result.status === "quoted" ? "error" : result.status };
}

function checkoutResult(result: Result) {
  return { status: result.status, hold: hold(result), quote: quote(result.quote) };
}

// Lock waits are bounded in the database. A retry reuses the same intent key, so a
// transaction that did commit is returned as a replay instead of creating a second order.
export async function reserve(client: Client, intent: string, lines: BasketLine[],
  shippingId: string, billingId: string | null, token: string) {
  for (let attempt = 0; ; attempt++) {
    const result = await call(client, "reserve_checkout",
      { intent, lines, shipping_id: shippingId, billing_id: billingId, quote_token: token });
    if (result.status !== "busy" || attempt === 2) return checkoutResult(result);
    await new Promise(resolve => setTimeout(resolve, 150 * (attempt + 1)));
  }
}

export async function status(client: Client, order: string) {
  return checkoutResult(await call(client, "checkout_status", { target: order }));
}

export async function release(client: Client, order: string) {
  return checkoutResult(await call(client, "release_checkout", { target: order }));
}
