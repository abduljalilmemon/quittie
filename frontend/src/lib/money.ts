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

/**
 * What a person typed, in cents: "12,5" or "12.50" -> 1250. Null if it isn't an amount.
 * Works on the digits, never with floats. No thousands separators: "1.234" could mean two things.
 */
export function parseEuros(text: string): number | null {
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(text.replace(/[\s€]/g, ""));
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

/** 1250 -> "12,50", for an input field. */
export function centsToInput(cents: number): string {
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, "0")}`;
}
