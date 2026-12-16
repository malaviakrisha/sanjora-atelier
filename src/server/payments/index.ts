import "server-only";
import { createClient } from "@supabase/supabase-js";
import { settings } from "@/server/auth/client";
import { record } from "./protocol";

export function config() {
  const key = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  const webhook = process.env.RAZORPAY_WEBHOOK_SECRET, account = process.env.RAZORPAY_ACCOUNT_ID;
  if (!["local","staging"].includes(process.env.APP_ENV ?? "") || !key || !/^rzp_test_[a-zA-Z0-9]+$/.test(key)
      || !secret || !webhook || webhook === secret || !account || !process.env.SUPABASE_SECRET_KEY) return null;
  return { key, secret, webhook, account };
}

export async function engine(operation: string, args: object = {}) {
  const db = settings(), key = process.env.SUPABASE_SECRET_KEY;
  if (!db || !key || !config()) throw new Error("Test payments unavailable");
  const client = createClient(db.url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await client.schema("api").rpc("payment_engine", { operation, args });
  if (error || !data) throw new Error("Payment storage unavailable");
  return record(data);
}

async function provider(path: string, body?: object, key?: string) {
  const credentials = config();
  if (!credentials) throw new Error("Missing test settings");
  const response = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(7000),
    headers: { Authorization: "Basic " + Buffer.from(credentials.key + ":" + credentials.secret).toString("base64"),
      "Content-Type": "application/json", ...(key ? { "X-Refund-Idempotency": key } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    if (key && [400,409,422].includes(response.status)) {
      const error = record(record(await response.json()).error);
      if (response.status !== 409 || !/in progress|being processed/i.test(String(error.description))) {
        await engine("refund_result", { key, facts: {} });
      }
    }
    throw new Error("Provider unavailable");
  }
  const result = record(await response.json());
  if (result.account_id !== undefined && result.account_id !== credentials.account) throw new Error("Account mismatch");
  return result;
}

export async function provision(local: Record<string, unknown>) {
  const { amount, receipt, order } = local;
  if (typeof receipt !== "string" || !Number.isSafeInteger(amount)) throw new Error("Invalid receipt");
  try {
    let remote;
    if (local.state === "new") {
      remote = await provider("orders", { amount, currency: "INR", receipt, partial_payment: false });
    } else {
      const list = await provider("orders?receipt=" + encodeURIComponent(receipt));
      if (!Array.isArray(list.items) || list.items.length !== 1) throw new Error("Ambiguous receipt");
      remote = record(list.items[0]);
    }
    if (remote.entity !== "order" || remote.partial_payment === true || remote.receipt !== receipt ||
        remote.amount !== amount || remote.currency !== "INR") throw new Error("Order mismatch");
    await engine("link", { order, facts: { amount, receipt, currency: "INR", gateway: remote.id } });
  } catch {
    await engine("uncertain", { order });
    throw new Error("Mapping pending");
  }
}

async function reconcile() {
  const local = await engine("claim");
  if (!local.order) return;
  if (!local.gateway) return provision(local);
  const list = await provider("orders/" + encodeURIComponent(String(local.gateway)) + "/payments");
  if (!Array.isArray(list.items)) throw new Error("Missing payments");
  for (const item of list.items) {
    const p = record(item);
    if (p.entity === "payment" && p.status === "captured" && p.order_id === local.gateway) {
      await engine("capture", { facts: { gateway: p.order_id, payment: p.id, status: p.status,
        captured: p.captured, amount: p.amount, currency: p.currency } });
    }
  }
}

async function refund() {
  const job = await engine("refund");
  if (typeof job.key !== "string" || typeof job.payment !== "string") return;
  const path = "payments/" + encodeURIComponent(job.payment);
  let result;
  if (job.refund) result = await provider(path + "/refunds/" + encodeURIComponent(String(job.refund)));
  else {
    const list = await provider(path + "/refunds");
    if (!Array.isArray(list.items)) throw new Error("Missing refund history");
    if (!list.items.length) result = await provider(path + "/refund", { amount: job.amount, receipt: job.key }, job.key);
    else {
      const prior = record(list.items[0]);
      result = list.items.length === 1 && prior.receipt === job.key ? prior : {};
    }
  }
  await engine("refund_result", { key: job.key, facts: result.entity === "refund" && result.currency === "INR"
    ? { payment: result.payment_id, refund: result.id, amount: result.amount, status: result.status } : {} });
}

async function inbox() {
  const { event, token, facts } = await engine("inbox");
  if (!event) return;
  const { payment, refund } = record(facts);
  const path = "payments/" + encodeURIComponent(String(payment));
  const p = await provider(path);
  const r = refund ? await provider(path + "/refunds/" + encodeURIComponent(String(refund))) : {};
  await engine("resolve", { event, token, facts: { payment: p.id, gateway: p.order_id, amount: p.amount,
    status: p.status, currency: p.currency, captured: p.captured }, refund: r.id, refundPayment: r.payment_id,
    refundCurrency: r.currency, refundAmount: r.amount, refundState: r.status, receipt: r.receipt });
}

export async function maintain() {
  const results = await Promise.allSettled([reconcile(), inbox(), refund()]);
  return results.every(result => result.status === "fulfilled");
}
