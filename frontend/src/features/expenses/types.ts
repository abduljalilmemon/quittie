// Expenses, balances and transfers from the API. All money is integer cents.

/** A deleted user is called "Deleted user". */
export type Person = { id: string; name: string; deleted: boolean };

export type Expense = {
  id: string;
  group: { id: string; name: string };
  title: string;
  amountCents: number;
  /** Calendar date, "2026-12-20". */
  date: string;
  paidBy: Person;
  splitType: "equal" | "exact";
  /** Always add up to amountCents. */
  shares: { user: Person; amountCents: number }[];
  /** What this expense means for you. Positive: others owe you for it. */
  yourNetCents: number;
  createdBy: Person;
};

export type ExpensePage = { items: Expense[]; nextCursor: string | null };

export type ExpenseInput = {
  title: string;
  amountCents: number;
  date: string;
  paidById: string;
  split:
    | { type: "equal"; participantIds: string[] }
    | { type: "exact"; shares: { userId: string; amountCents: number }[] };
};

export type Balance = { user: Person; balanceCents: number };

export type Transfer = { from: Person; to: Person; amountCents: number };
