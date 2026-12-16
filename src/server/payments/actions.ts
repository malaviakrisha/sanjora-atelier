"use server";

import { isUuid } from "@/lib/validation/checkout";
import { authClient, verified } from "@/server/auth/client";
import { checkOrigin } from "@/server/checkout";
import { config, engine, provision } from "./index";
import { callback, record } from "./protocol";

async function owned(order: string, operation: "begin" | "lookup") {
  await checkOrigin();
  if (!isUuid(order)) throw new Error("Invalid order");
  const client = await authClient(true);
  const user = await verified(client);
  if (!user) throw new Error("Sign in required");
  const { data, error } = await client.schema("api").rpc("checkout_status", { target: order });
  if (error || record(data).status !== "ok") throw new Error("Order unavailable");
  return engine(operation, { order, buyer: user.id });
}

export async function beginPayment(order: string) {
  const credentials = config();
  if (!credentials) return null;
  try {
    let local = await owned(order, "begin");
    if (local.state === "new") {
      await provision(local);
      local = await owned(order, "begin");
    }
    if (local.state !== "linked" || typeof local.gateway !== "string" || typeof local.amount !== "number") return null;
    return { key: credentials.key, order_id: local.gateway, amount: local.amount, currency: "INR" };
  } catch { return null; }
}

export async function verifyCheckoutCallback(order: string, input: unknown) {
  const credentials = config();
  if (!credentials) return false;
  try {
    const local = await owned(order, "lookup");
    return typeof local.gateway === "string" && callback(input, local.gateway, credentials.secret);
  } catch { return false; }
}
