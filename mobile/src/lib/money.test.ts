import {
  MAX_AMOUNT_CENTS,
  centsToInput,
  formatCents,
  formatSignedCents,
  parseCents,
} from "./money";

// Intl puts a no-break space (U+00A0) before "€". Normalise it so the tests read plainly.
const plain = (text: string) => text.replace(/\u00a0/g, " ");

describe("formatCents", () => {
  it.each([
    [1234, "12,34 €"],
    [5, "0,05 €"],
    [0, "0,00 €"],
    [100000, "1.000,00 €"],
    [MAX_AMOUNT_CENTS, "999.999.999,99 €"],
  ])("formats %i as %s", (cents, expected) => {
    expect(plain(formatCents(cents))).toBe(expected);
  });

  it.each([12.5, Number.NaN, Number.POSITIVE_INFINITY])("rejects %p, which is not whole cents", (value) => {
    expect(() => formatCents(value)).toThrow(TypeError);
  });
});

describe("formatSignedCents", () => {
  it("shows + for money owed to you, − (U+2212) for money you owe, nothing for 0", () => {
    expect(plain(formatSignedCents(4250))).toBe("+42,50 €");
    expect(plain(formatSignedCents(-1820))).toBe("−18,20 €");
    expect(plain(formatSignedCents(0))).toBe("0,00 €");
  });
});

describe("centsToInput", () => {
  it.each([
    [1234, "12,34"],
    [5, "0,05"],
    [100000, "1000,00"],
  ])("turns %i into %s", (cents, expected) => {
    expect(centsToInput(cents)).toBe(expected);
  });

  it("round-trips through parseCents", () => {
    for (const cents of [1, 99, 100, 1001, 6420, MAX_AMOUNT_CENTS]) {
      expect(parseCents(centsToInput(cents))).toEqual({ ok: true, cents });
    }
  });
});

describe("parseCents", () => {
  it.each([
    ["12,34", 1234],
    ["12.34", 1234],
    ["12", 1200],
    ["12,5", 1250],
    ["12,", 1200],
    [",50", 50],
    ["0,01", 1],
    ["007,10", 710],
    [" 64,20 € ", 6420],
    ["999999999,99", MAX_AMOUNT_CENTS],
  ])("reads %p as %i cents", (input, cents) => {
    expect(parseCents(input)).toEqual({ ok: true, cents });
  });

  it("never goes through a float: 1,005 is rejected, not rounded", () => {
    // Math.round(parseFloat("1.005") * 100) would give 100, a classic float bug.
    expect(parseCents("1,005")).toEqual({ ok: false, error: "too_many_decimals" });
  });

  it("is exact where floats are not", () => {
    expect(parseCents("0,29")).toEqual({ ok: true, cents: 29 }); // 0.29 * 100 = 28.999…
    expect(parseCents("4,35")).toEqual({ ok: true, cents: 435 }); // 4.35 * 100 = 434.999…
  });

  it.each([
    ["", "empty"],
    ["   ", "empty"],
    ["€", "empty"],
    [",", "invalid"],
    ["abc", "invalid"],
    ["-5", "invalid"],
    ["1.234,56", "invalid"],
    ["12,3,4", "invalid"],
    ["1e3", "invalid"],
    ["0", "zero"],
    ["0,00", "zero"],
    ["1000000000", "too_large"],
    ["99999999999999999999", "too_large"],
  ])("rejects %p with %s", (input, error) => {
    expect(parseCents(input)).toEqual({ ok: false, error });
  });
});
