// Browser-only guest cart (Q24). It holds IDs, quantities and one merge key, never stock.
// Any change rotates the merge key, so each distinct payload merges at most once.
import { basket, type BasketLine } from "@/lib/validation/checkout";

const KEY = "atelier.cart.v1";
export type GuestCart = { mergeKey: string; updatedAt: number; lines: BasketLine[] };

export function readGuest(): GuestCart {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (typeof raw === "object" && raw !== null && "mergeKey" in raw && "updatedAt" in raw && "lines" in raw
      && typeof raw.mergeKey === "string" && typeof raw.updatedAt === "number") {
      const lines = Array.isArray(raw.lines) && raw.lines.length ? basket(raw.lines) : [];
      if (lines) return { mergeKey: raw.mergeKey, updatedAt: raw.updatedAt, lines };
    }
  } catch { /* Corrupt or blocked storage behaves as an empty cart. */ }
  return { mergeKey: crypto.randomUUID(), updatedAt: Date.now(), lines: [] };
}

export function writeGuest(lines: BasketLine[]) {
  const next = { mergeKey: crypto.randomUUID(), updatedAt: Date.now(), lines: lines.filter(l => l.quantity > 0) };
  try {
    if (next.lines.length) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch { return null; } // Never announce success if persistence failed.
  window.dispatchEvent(new Event("atelier-cart"));
  return next;
}

export function clearGuest(mergeKey: string) {
  // Only clear the payload that was merged. A newer edit in another tab survives.
  if (readGuest().mergeKey === mergeKey) writeGuest([]);
}

export function onGuestChange(listener: () => void) {
  const storage = (event: StorageEvent) => { if (event.key === KEY) listener(); };
  window.addEventListener("storage", storage);
  window.addEventListener("atelier-cart", listener);
  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener("atelier-cart", listener);
  };
}
