/** What was read from a receipt photo. Null: not readable, the user fills it in. */
export type ReceiptSuggestion = {
  shop: string | null;
  /** Calendar date, "2026-12-20". */
  date: string | null;
  totalCents: number | null;
  /** Null: the receipt shows no currency. */
  currency: "EUR" | null;
  /** Amounts can be negative: discounts and bottle deposits. */
  items: { title: string | null; amountCents: number | null }[];
  /** Null: can't be told. */
  itemsMatchTotal: boolean | null;
};
