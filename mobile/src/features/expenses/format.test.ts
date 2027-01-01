import type { Expense } from "@/api/types";

import { formatCents } from "@/lib/money";

import { byDay, dayLabel, involvesYou, localDate, paidText, splitLabel } from "./format";

const now = new Date(2027, 0, 1, 10, 0); // 1 Jan 2027, local time

describe("dayLabel", () => {
  it("says Today and Yesterday, also across a year", () => {
    expect(dayLabel("2027-01-01", now)).toBe("Today");
    expect(dayLabel("2026-12-31", now)).toBe("Yesterday");
  });
  it("shows the year only for another year", () => {
    expect(dayLabel("2027-01-15", new Date(2027, 0, 20))).toBe("15 Jan");
    expect(dayLabel("2026-12-20", now)).toBe("20 Dec 2026");
  });
});

it("localDate pads month and day", () => {
  expect(localDate(new Date(2027, 2, 5))).toBe("2027-03-05");
});

const sara = { id: "a1", name: "Sara" };
const jonas = { id: "b2", name: "Jonas" };
function expense(id: string, date: string, over: Partial<Expense> = {}): Expense {
  return {
    id,
    group: { id: "g1", name: "Flat 4B" },
    title: "Groceries",
    amount_cents: 6420,
    date,
    paid_by: sara,
    split_type: "equal",
    shares: [
      { user: sara, amount_cents: 3210 },
      { user: jonas, amount_cents: 3210 },
    ],
    your_net_cents: 3210,
    created_by: sara,
    created_at: "2026-12-20T18:04:00Z",
    ...over,
  };
}

it("byDay keeps the order and groups runs of the same date", () => {
  const days = byDay([expense("1", "2027-01-01"), expense("2", "2027-01-01"), expense("3", "2026-12-20")]);
  expect(days.map((d) => [d.date, d.items.map((e) => e.id)])).toEqual([
    ["2027-01-01", ["1", "2"]],
    ["2026-12-20", ["3"]],
  ]);
});

it("paidText says You for your own payments", () => {
  expect(paidText(expense("1", "2027-01-01"), "a1")).toBe(`You paid ${formatCents(6420)}`);
  expect(paidText(expense("1", "2027-01-01"), "b2")).toBe(`Sara paid ${formatCents(6420)}`);
});

it("involvesYou: payer or share, else not", () => {
  expect(involvesYou(expense("1", "2027-01-01"), "a1")).toBe(true);
  expect(involvesYou(expense("1", "2027-01-01"), "b2")).toBe(true);
  expect(involvesYou(expense("1", "2027-01-01"), "c3")).toBe(false);
});

it("splitLabel knows the three types and falls back for new ones", () => {
  expect(splitLabel("equal")).toBe("Split equally");
  expect(splitLabel("exact")).toBe("Split by exact amounts");
  expect(splitLabel("shares")).toBe("Split by shares");
  expect(splitLabel("percent")).toBe("Split");
});
