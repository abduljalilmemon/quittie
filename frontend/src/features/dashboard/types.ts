// Shapes the dashboard needs. All money is integer cents.

import type { GroupSummary } from "@/features/groups/types";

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
  groups: GroupSummary[];
  recentExpenses: Expense[];
  settlements: Settlement[];
};
