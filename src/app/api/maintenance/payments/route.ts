import { timingSafeEqual } from "node:crypto";
import { maintain } from "@/server/payments";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = process.env.JOB_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  const authorized = secret && secret.length >= 32 && expected.length === supplied.length && timingSafeEqual(expected, supplied);
  return new Response(null, { status: !authorized ? 401 : await maintain() ? 204 : 503, headers: { "Cache-Control": "no-store" } });
}
