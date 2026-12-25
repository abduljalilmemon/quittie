import { apiFetch } from "@/lib/api";

import type { ReceiptSuggestion } from "./types";

type ScanResponse = {
  shop: string | null;
  date: string | null;
  total_cents: number | null;
  currency: "EUR" | null;
  items: { title: string | null; amount_cents: number | null }[];
  items_match_total: boolean | null;
};

// The server waits up to 30 s for the AI and tries a second time.
const SCAN_TIMEOUT_MS = 75_000;

/** Reads a receipt photo. A suggestion only: it doesn't create an expense. */
export async function scanReceipt(photo: File): Promise<ReceiptSuggestion> {
  const r = await apiFetch<ScanResponse>("/receipts/scan", {
    method: "POST",
    body: photo,
    timeoutMs: SCAN_TIMEOUT_MS,
  });
  return {
    shop: r.shop,
    date: r.date,
    totalCents: r.total_cents,
    currency: r.currency,
    items: r.items.map((i) => ({ title: i.title, amountCents: i.amount_cents })),
    itemsMatchTotal: r.items_match_total,
  };
}
