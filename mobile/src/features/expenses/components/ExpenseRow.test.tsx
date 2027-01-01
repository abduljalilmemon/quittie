import { fireEvent, render, screen } from "@testing-library/react-native";

import type { Expense } from "@/api/types";

import { ExpenseRow } from "./ExpenseRow";

const sara = { id: "a1", name: "Sara" };
const jonas = { id: "b2", name: "Jonas" };
const lena = { id: "c3", name: "Lena" };

const base: Expense = {
  id: "e1",
  group: { id: "g1", name: "Flat 4B" },
  title: "Groceries at REWE",
  amount_cents: 10000,
  date: "2026-12-20",
  paid_by: sara,
  split_type: "shares",
  shares: [
    { user: sara, amount_cents: 6667, weight: 2 },
    { user: jonas, amount_cents: 3333, weight: 1 },
  ],
  your_net_cents: 3333,
  created_by: jonas,
  created_at: "2026-12-20T18:04:00Z",
};

describe("ExpenseRow", () => {
  it("shows who paid and what it means for you", async () => {
    await render(<ExpenseRow expense={base} meId="a1" />);
    expect(screen.getByText("Groceries at REWE")).toBeTruthy();
    expect(screen.getByText("You paid 100,00 €")).toBeTruthy();
    expect(screen.getByText("+33,33 €")).toBeTruthy();
    expect(screen.queryByText("Split by shares")).toBeNull();
  });

  it("opens the split with weights for a shares split", async () => {
    await render(<ExpenseRow expense={base} meId="b2" />);
    await fireEvent.press(screen.getByRole("button"));
    expect(screen.getByText("Split by shares")).toBeTruthy();
    expect(screen.getByText("66,67 €")).toBeTruthy();
    expect(screen.getByText("  ×2")).toBeTruthy();
    expect(screen.getByText("Added by You")).toBeTruthy();
  });

  it("says not in it when you neither paid nor have a share", async () => {
    await render(<ExpenseRow expense={{ ...base, your_net_cents: 0 }} meId={lena.id} />);
    expect(screen.getByText("not in it")).toBeTruthy();
  });

  it("shows no weights for an equal split", async () => {
    const equal: Expense = {
      ...base,
      split_type: "equal",
      shares: base.shares.map((s) => ({ ...s, amount_cents: 5000, weight: null })),
    };
    await render(<ExpenseRow expense={equal} meId="a1" />);
    await fireEvent.press(screen.getByRole("button"));
    expect(screen.getByText("Split equally")).toBeTruthy();
    expect(screen.queryByText(/×/)).toBeNull();
  });
});
