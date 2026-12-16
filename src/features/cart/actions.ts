"use server";

import { redirect } from "next/navigation";
import { basket, isUuid, MAX_UNITS, STATES, type BasketLine } from "@/lib/validation/checkout";
import * as checkout from "@/server/checkout";
import { lookup } from "@/server/store";

// Every action is reachable by direct POST. Each checks origin and the live session,
// validates its arguments and leaves prices, stock and state to the database.

const signedOut = { status: "signed_out", lines: [], available: undefined, unknown: 0 };

export async function lookupGuestCart(ids: unknown) {
  await checkout.checkOrigin();
  if (!Array.isArray(ids) || !ids.every(isUuid)) return null;
  return lookup(ids).catch(() => null);
}

export async function readCart() {
  await checkout.checkOrigin();
  const client = await checkout.buyer(true);
  return client ? checkout.cart(client) : signedOut;
}

export async function updateCart(item: unknown, units: unknown) {
  await checkout.checkOrigin();
  if (!isUuid(item) || typeof units !== "number" || !Number.isSafeInteger(units) || units < 0 || units > MAX_UNITS)
    return { ...signedOut, status: "invalid" };
  const client = await checkout.buyer(true);
  return client ? checkout.setQuantity(client, item, units) : signedOut;
}

// Adds one unit for a signed-in buyer. A guest's browser keeps its own cart instead.
export async function addToCart(item: unknown) {
  await checkout.checkOrigin();
  if (!isUuid(item)) return { ...signedOut, status: "invalid" };
  const client = await checkout.buyer(true);
  if (!client) return signedOut;
  const current = await checkout.cart(client);
  if (current.status !== "ok") return current;
  const units = (current.lines.find(l => l.id === item)?.quantity ?? 0) + 1;
  return checkout.setQuantity(client, item, Math.min(units, MAX_UNITS));
}

export async function mergeGuestCart(mergeKey: unknown, lines: unknown) {
  await checkout.checkOrigin();
  const parsed = basket(lines);
  if (!isUuid(mergeKey) || !parsed) return { ...signedOut, status: "invalid" };
  const client = await checkout.buyer(true);
  return client ? checkout.merge(client, mergeKey, parsed) : signedOut;
}

function selection(lines: unknown, shippingId: unknown, billingId: unknown) {
  const parsed: BasketLine[] | null = basket(lines);
  const ship = shippingId === null ? null : isUuid(shippingId) ? shippingId : undefined;
  const bill = billingId === null ? null : isUuid(billingId) ? billingId : undefined;
  return parsed && ship !== undefined && bill !== undefined ? { lines: parsed, shippingId: ship, billingId: bill } : null;
}

export async function quoteCheckout(lines: unknown, shippingId: unknown, billingId: unknown) {
  await checkout.checkOrigin();
  const input = selection(lines, shippingId, billingId);
  if (!input) return { status: "invalid" };
  const client = await checkout.buyer(true);
  return client ? checkout.priceBasket(client, input.lines, input.shippingId, input.billingId) : { status: "signed_out" };
}

export async function reserveCheckout(intent: unknown, lines: unknown, shippingId: unknown, billingId: unknown, token: unknown) {
  await checkout.checkOrigin();
  const input = selection(lines, shippingId, billingId);
  if (!input || !isUuid(intent) || !input.shippingId || typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token))
    return { status: "invalid", hold: null, quote: null };
  const client = await checkout.buyer(true);
  if (!client) return { status: "signed_out", hold: null, quote: null };
  return checkout.reserve(client, intent, input.lines, input.shippingId, input.billingId, token);
}

export async function readCheckoutStatus(order: unknown) {
  await checkout.checkOrigin();
  const client = isUuid(order) ? await checkout.buyer(true) : null;
  return client && isUuid(order) ? checkout.status(client, order) : { status: "signed_out", hold: null, quote: null };
}

export async function releaseCheckout(order: unknown) {
  await checkout.checkOrigin();
  const client = isUuid(order) ? await checkout.buyer(true) : null;
  return client && isUuid(order) ? checkout.release(client, order) : { status: "signed_out", hold: null, quote: null };
}

const FIELDS = ["recipient", "phone", "line1", "line2", "city", "state_code", "pin"] as const;

// Form action for /account/addresses. The database repeats every check below.
export async function manageAddress(form: FormData) {
  await checkout.checkOrigin();
  const client = await checkout.buyer(true);
  if (!client) redirect("/auth/signin");
  const id = form.get("id");
  const address = typeof id === "string" && isUuid(id) ? id : null;
  if (form.get("intent") === "delete") {
    redirect("/account/addresses?status=" + (address && await checkout.deleteAddress(client, address) ? "deleted" : "error"));
  }
  const fields: Record<string, string> = {};
  for (const key of FIELDS) {
    const value = form.get(key);
    if (typeof value !== "string") redirect("/account/addresses?status=error");
    const trimmed = value.trim();
    if (trimmed || key !== "line2") fields[key] = key === "state_code" ? trimmed.toUpperCase() : trimmed;
  }
  const valid = /^\+[1-9]\d{7,14}$/.test(fields.phone) && /^[1-9]\d{5}$/.test(fields.pin)
    && (STATES as readonly string[]).includes(fields.state_code)
    && !!fields.recipient && !!fields.line1 && !!fields.city;
  const saved = valid && await checkout.saveAddress(client, address, fields);
  redirect("/account/addresses?status=" + (saved ? "saved" : "error"));
}
