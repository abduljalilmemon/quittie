// Money is always integer cents (docs/money-rules.md). EUR only for now.
// Formatting matches the web app (frontend/src/lib/money.ts), so both show the same text.

/** The largest amount an expense or GiroCode can hold: 999.999.999,99 €. Same as the backend. */
export const MAX_AMOUNT_CENTS = 99_999_999_999;

const eur = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

function assertCents(cents: number): void {
  if (!Number.isSafeInteger(cents)) {
    // A money bug must be loud: never show a rounded float as if it were right.
    throw new TypeError(`Expected whole cents, got ${cents}`);
  }
}

/** 1234 -> "12,34 €". Dividing by 100 is for display only. */
export function formatCents(cents: number): string {
  assertCents(cents);
  return eur.format(cents / 100);
}

/** Like formatCents, but always shows the sign: +12,34 € / −12,34 € / 0,00 €. */
export function formatSignedCents(cents: number): string {
  const abs = formatCents(Math.abs(cents));
  if (cents > 0) return `+${abs}`;
  if (cents < 0) return `−${abs}`; // U+2212 minus, like the web app
  return abs;
}

/** 1234 -> "12,34", for an input field the user edits. No currency sign. */
export function centsToInput(cents: number): string {
  assertCents(cents);
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
}

export type ParseCentsError = "empty" | "invalid" | "too_many_decimals" | "zero" | "too_large";

export type ParseCentsResult = { ok: true; cents: number } | { ok: false; error: ParseCentsError };

// Digits, then optionally one "," or "." and up to any digits (checked below).
// No thousands separators: "1.234,56" is rejected rather than guessed.
const AMOUNT = /^(\d*)(?:[.,](\d*))?$/;
const MAX_EURO_DIGITS = 9; // 999.999.999 €

/**
 * Parse what the user typed into cents, without floats.
 * Accepts "12,34", "12.34", "12", "12,5" (1250), ",50" (50). Spaces and a trailing "€" are ignored.
 * The amount must be greater than 0 and at most MAX_AMOUNT_CENTS.
 */
export function parseCents(input: string): ParseCentsResult {
  const text = input.replace(/\s|€/g, "");
  if (text === "") return { ok: false, error: "empty" };

  const match = AMOUNT.exec(text);
  if (!match) return { ok: false, error: "invalid" };
  const euros = match[1] ?? "";
  const decimals = match[2] ?? "";
  if (euros === "" && decimals === "") return { ok: false, error: "invalid" };
  if (decimals.length > 2) return { ok: false, error: "too_many_decimals" };

  const wholeEuros = euros.replace(/^0+(?=\d)/, "");
  if (wholeEuros.length > MAX_EURO_DIGITS) return { ok: false, error: "too_large" };

  // Built from the digit strings: 12 € and "5" -> 1200 + 50. Every step is a safe integer.
  const cents = Number(wholeEuros || "0") * 100 + Number(decimals.padEnd(2, "0"));
  if (cents === 0) return { ok: false, error: "zero" };
  if (cents > MAX_AMOUNT_CENTS) return { ok: false, error: "too_large" };
  return { ok: true, cents };
}
