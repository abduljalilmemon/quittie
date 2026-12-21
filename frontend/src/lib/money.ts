// Money is always integer cents (see docs/money-rules.md). EUR only for now.

const eur = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

/** 1234 -> "12,34 €". */
export function formatCents(cents: number): string {
  return eur.format(cents / 100);
}

/** Like formatCents, but always shows the sign: +12,34 € / −12,34 €. */
export function formatSignedCents(cents: number): string {
  const abs = formatCents(Math.abs(cents));
  if (cents > 0) return `+${abs}`;
  if (cents < 0) return `−${abs}`;
  return abs;
}
