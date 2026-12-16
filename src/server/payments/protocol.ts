import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};
}

export function signed(bytes: Buffer | string, signature: unknown, secret: string) {
  if (!secret || typeof signature !== "string" || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  return timingSafeEqual(createHmac("sha256", secret).update(bytes).digest(), Buffer.from(signature, "hex"));
}

export function callback(input: unknown, gateway: string, secret: string) {
  const { razorpay_order_id: order, razorpay_payment_id: payment, razorpay_signature: signature } = record(input);
  return order === gateway && typeof payment === "string" && /^pay_[A-Za-z0-9]{1,80}$/.test(payment)
    && signed(gateway + "|" + payment, signature, secret);
}

export async function receive(request: Request, secret: string, account: string, persist: (data: object) => Promise<unknown>) {
  const event = request.headers.get("x-razorpay-event-id");
  if (!event || !/^[\w-]{1,128}$/.test(event) || !request.body) return 400;
  const reader = request.body.getReader();
  const chunks: Buffer[] = [];
  let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > 262144) { await reader.cancel(); return 413; }
    chunks.push(Buffer.from(part.value));
  }
  const bytes = Buffer.concat(chunks);
  if (!signed(bytes, request.headers.get("x-razorpay-signature"), secret)) return 401;
  let body;
  try { body = record(JSON.parse(new TextDecoder("utf8", { fatal: true }).decode(bytes))); }
  catch { return 400; }
  const kind = body.event;
  if (!account || body.account_id !== account || body.entity !== "event" || typeof kind !== "string") return 400;
  if (!/^(payment\.(authorized|captured|failed|dispute\.(created|won|lost|closed|under_review|action_required))|order\.paid|refund\.(created|processed|failed|speed_changed))$/.test(kind)) return 204;
  const payload = record(body.payload);
  const entity = (key: string) => record(record(payload[key]).entity);
  const p = entity("payment"), d = entity("dispute"), r = entity("refund");
  const dispute = kind.startsWith("payment.dispute.");
  const refund = kind.startsWith("refund.");
  const payment = dispute ? d.payment_id : refund ? r.payment_id : p.id;
  if (typeof payment !== "string" || !/^pay_[A-Za-z0-9]{1,80}$/.test(payment)) return 400;
  if (!refund && !dispute && (typeof p.order_id !== "string" || !/^order_[A-Za-z0-9]{1,80}$/.test(p.order_id))) return 400;
  const tag = (value: unknown) => typeof value === "string" && /^[\w-]{1,96}$/.test(value) ? value : undefined;
  if ((dispute && !tag(d.id)) || (refund && !tag(r.id))) return 400;
  const seconds = Number(d.respond_by);
  const facts = { kind, payment, gateway: tag(p.order_id), status: tag(p.status),
    captured: p.captured === true, amount: Number.isSafeInteger(p.amount) ? p.amount : undefined,
    currency: tag(p.currency), dispute: tag(d.id), refund: tag(r.id), stage: tag(d.phase) ?? tag(d.stage),
    disputeStatus: typeof d.status === "string" && /^(open|opened|under_review|won|lost|closed|accepted|contested)$/.test(d.status) ? d.status : "open",
    respondBy: Number.isSafeInteger(seconds) && seconds > 0 && seconds < 1e11 ? seconds : undefined };
  try {
    await persist({ event, facts, digest: createHash("sha256").update(bytes).digest("hex") });
    return 204;
  } catch { return 503; }
}
