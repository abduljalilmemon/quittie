// Shapes the dashboard needs. All money is integer cents.

import type { GroupSummary } from "@/features/groups/types";

export type Expense = {
  id: string;
  title: string;
  groupName: string;
  paidBy: string;
  amountCents: number;
  /** What it means for you: positive if others owe you for it (your_net_cents). */
  yourShareCents: number;
  date: string; // ISO date, e.g. "2026-12-20"
};

export type Settlement = {
  id: string;
  /** "you-owe": you pay them. "owes-you": they pay you. */
  direction: "you-owe" | "owes-you";
  person: string;
  personId: string;
  groupId: string;
  groupName: string;
  amountCents: number;
};

export type DashboardData = {
  totals: { owedToYou: number; youOwe: number; net: number };
  groups: GroupSummary[];
  recentExpenses: Expense[];
  settlements: Settlement[];
};
