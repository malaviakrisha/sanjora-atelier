import "server-only";
import { createHmac } from "node:crypto";
import { settings } from "./client";

export async function allowed(bucket: string, identity: string) {
  const config = settings();
  const key = process.env.SUPABASE_SECRET_KEY;
  const pepper = process.env.AUTH_RATE_SECRET;
  if (!config || !key || !pepper || pepper.length < 32) return false;
  const subject = createHmac("sha256", pepper).update(identity).digest("hex");
  // Dedicated call without request cookies. Send a bearer only for legacy signed keys.
  const headers = new Headers({ apikey: key, "Content-Profile": "api", "Content-Type": "application/json" });
  if (key.startsWith("eyJ")) headers.set("Authorization", "Bearer " + key);
  const result = await fetch(config.url + "/rest/v1/rpc/auth_limit", {
    method:"POST", headers, body: JSON.stringify({ bucket, subject }),
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
  }).catch(() => null);
  return !!result?.ok && await result.json() === true;
}
