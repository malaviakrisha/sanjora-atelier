// Client-safe transport shapes for the cart and checkout. Amounts are integer paise.
// The database recomputes every price, fee and tax. Nothing here is authoritative.

export type BasketLine = { id: string; quantity: number };
export type CartLine = { id: string; slug: string; name: string; price: number; material: string;
  size: string | null; sellable: boolean; available: number; quantity: number };
export type Address = { id: string; recipient: string; phone: string; line1: string; line2?: string;
  city: string; state_code: string; pin: string };
export type Issue = { code: string; id?: string; available?: number };
export type Tax = { tax: number; cgst: number; sgst: number; igst: number };
export type QuoteLine = Tax & { id: string; slug: string; name: string; unit: number; quantity: number;
  gross: number; taxable: number; rate: number | null };
export type Quote = { lines: QuoteLine[]; merchandise: number; shipping: number; delivery: Tax & { gross: number };
  tax: number; rounding: number; total: number; supply: "intra" | "inter" | null; token: string; issues: Issue[] };
export type Hold = { order: string; state: string; hold: string | null; total: number; expiresAt: string | null };

export const MAX_LINES = 50;
export const MAX_UNITS = 10000;
export const STATES = ["AN","AP","AR","AS","BR","CH","CG","DH","DL","GA","GJ","HR","HP","JK","JH","KA","KL",
  "LA","LD","MP","MH","MN","ML","MZ","NL","OD","PY","PB","RJ","SK","TN","TS","TR","UP","UK","WB"] as const;

export const isUuid = (v: unknown): v is string =>
  typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const record = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const count = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const signed = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v);
const text = (v: unknown): v is string => typeof v === "string";

export function basket(value: unknown): BasketLine[] | null {
  if (!Array.isArray(value) || !value.length || value.length > MAX_LINES) return null;
  const lines = value.map(l => record(l) && isUuid(l.id) && count(l.quantity) && l.quantity >= 1
    && l.quantity <= MAX_UNITS ? { id: l.id, quantity: l.quantity } : null);
  if (lines.some(l => !l) || new Set(lines.map(l => l?.id)).size !== lines.length) return null;
  return lines as BasketLine[];
}

function isCartLine(v: unknown): v is CartLine {
  return record(v) && isUuid(v.id) && text(v.slug) && text(v.name) && count(v.price) && text(v.material)
    && (v.size === null || text(v.size)) && typeof v.sellable === "boolean" && count(v.available)
    && (v.quantity === undefined || count(v.quantity));
}
export function cartLines(value: unknown): CartLine[] | null {
  return Array.isArray(value) && value.length <= MAX_LINES && value.every(isCartLine)
    ? value.map(l => ({ ...l, quantity: l.quantity ?? 0 })) : null;
}

export function addresses(value: unknown): Address[] | null {
  const ok = (a: unknown): a is Address => record(a) && isUuid(a.id) && text(a.recipient) && text(a.phone)
    && text(a.line1) && (a.line2 === undefined || text(a.line2)) && text(a.city) && text(a.state_code) && text(a.pin);
  return Array.isArray(value) && value.every(ok) ? value : null;
}

const tax = (v: Record<string, unknown>) => count(v.tax) && count(v.cgst) && count(v.sgst) && count(v.igst);
export function quote(value: unknown): Quote | null {
  if (!record(value) || !Array.isArray(value.lines) || !record(value.delivery) || !tax(value.delivery)
    || !count(value.delivery.gross) || !count(value.merchandise) || !count(value.shipping) || !count(value.tax)
    || !signed(value.rounding) || !count(value.total) || !text(value.token) || !Array.isArray(value.issues)
    || !(value.supply === null || value.supply === "intra" || value.supply === "inter")) return null;
  const lines = value.lines.every(l => record(l) && isUuid(l.id) && text(l.slug) && text(l.name) && count(l.unit)
    && count(l.quantity) && count(l.gross) && count(l.taxable) && tax(l) && (l.rate === null || count(l.rate)));
  const issues = value.issues.every(i => record(i) && text(i.code) && (i.id === undefined || isUuid(i.id))
    && (i.available === undefined || count(i.available)));
  return lines && issues ? value as Quote : null;
}

export function hold(value: unknown): Hold | null {
  return record(value) && isUuid(value.order) && text(value.state) && count(value.total)
    && (value.hold === null || text(value.hold)) && (value.expiresAt === null || text(value.expiresAt))
    ? { order: value.order, state: value.state, hold: value.hold, total: value.total, expiresAt: value.expiresAt } : null;
}
