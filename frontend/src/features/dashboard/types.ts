// Shapes the dashboard needs. All money is integer cents.

export type GroupSummary = {
  id: string;
  name: string;
  emoji: string;
  memberCount: number;
  /** Positive: the group owes you. Negative: you owe the group. */
  yourBalanceCents: number;
};

export type Expense = {
  id: string;
  title: string;
  groupName: string;
  paidBy: string;
  amountCents: number;
  /** Your share of it (what you owe or are owed for it). */
  yourShareCents: number;
  date: string; // ISO date, e.g. "2026-12-20"
};

export type Settlement = {
  id: string;
  /** "you-owe": you pay them. "owes-you": they pay you. */
  direction: "you-owe" | "owes-you";
  person: string;
  amountCents: number;
};

export type DashboardData = {
  userName: string;
  groups: GroupSummary[];
  recentExpenses: Expense[];
  settlements: Settlement[];
};
