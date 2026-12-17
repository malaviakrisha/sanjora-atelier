import "server-only";
import { notFound, redirect } from "next/navigation";
import { buyer } from "@/server/checkout";
import { owner } from "@/server/catalogue";
import { isUuid } from "@/lib/validation/checkout";

export function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};
}

export async function orders(op: string, target: string | null, fields: Record<string,string> = {}) {
  if (target !== null && !isUuid(target)) notFound();
  const personal = ["list","detail","cancel","erasure"].includes(op);
  const api = personal ? (await buyer())?.schema("api") : await owner();
  if (!api) redirect("/auth/signin");
  const {data,error} = await api.rpc("orders_action",{op,target,fields});
  if (error || !data) return { status:"error" } as Record<string,unknown>;
  const result = object(data);
  if (result.status === "missing") notFound();
  return result;
}
