"use server";

import { redirect } from "next/navigation";
import { checkOrigin } from "@/server/checkout";
import { isUuid } from "@/lib/validation/checkout";
import { orders, object } from "./index";

export async function updateOrder(form: FormData) {
  await checkOrigin();
  function field(name: string) {
    const value = form.get(name);
    if (typeof value !== "string" || value.length > 64 || form.getAll(name).length !== 1) throw Error("Invalid form");
    return value.trim();
  }
  const op = field("op");
  const personal = ["cancel","erasure"].includes(op);
  if (!personal && !["processing","packed","shipped","delivered","returned",
    "restock","pause","resume"].includes(op)) throw Error("Invalid action");
  const target = ["pause","resume","erasure"].includes(op) ? null : field("order");
  if (target !== null && !isUuid(target)) throw Error("Invalid order");
  const allowed = ["op",...(target ? ["order"] : [])];
  for (const key of form.keys()) if (!key.startsWith("$ACTION_") && !allowed.includes(key)) throw Error("Invalid form");
  const result = await orders(op,target);
  const path = personal ? "/account/orders" : "/admin/orders";
  redirect(path + (target ? "/" + target : "") + "?status=" + encodeURIComponent(String(result.status)));
}

export async function viewContact(_: string, form: FormData) {
  await checkOrigin();
  const target = form.get("order");
  if (!isUuid(target)) return "Invalid order";
  const data = await orders("contact",target);
  if (data.status === "reauth") return "Verify your authenticator again in My account.";
  if (!data.address) return "Delivery details unavailable.";
  const a = object(data.address);
  return [a.recipient,a.line1,a.line2,a.city,a.state_code,a.pin,a.phone,data.email]
    .filter(v=>typeof v === "string" && v).join(" · ");
}
