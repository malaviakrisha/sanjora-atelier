import { config, engine } from "@/server/payments";
import { receive } from "@/server/payments/protocol";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const test = config();
  const status = test ? await receive(request, test.webhook, test.account, data => engine("receive", data)) : 503;
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}
