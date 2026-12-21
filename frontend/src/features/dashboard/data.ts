// Demo data until the backend has groups and expenses APIs.
// Replace getDashboardData() with a real API call (features/dashboard/api.ts) later.

import type { DashboardData } from "./types";

const demo: DashboardData = {
  userName: "Shaheryar",
  groups: [
    { id: "g1", name: "Flat 4B", emoji: "🏠", memberCount: 4, yourBalanceCents: 4250 },
    { id: "g2", name: "Berlin trip", emoji: "✈️", memberCount: 5, yourBalanceCents: -1820 },
    { id: "g3", name: "Uni lunch", emoji: "🍜", memberCount: 3, yourBalanceCents: 1820 },
    { id: "g4", name: "Football 5-a-side", emoji: "⚽", memberCount: 10, yourBalanceCents: 0 },
  ],
  recentExpenses: [
    {
      id: "e1",
      title: "Groceries at REWE",
      groupName: "Flat 4B",
      paidBy: "You",
      amountCents: 6420,
      yourShareCents: 4815,
      date: "2026-12-20",
    },
    {
      id: "e2",
      title: "Train tickets",
      groupName: "Berlin trip",
      paidBy: "Sara",
      amountCents: 9100,
      yourShareCents: -1820,
      date: "2026-12-19",
    },
    {
      id: "e3",
      title: "Ramen",
      groupName: "Uni lunch",
      paidBy: "You",
      amountCents: 2730,
      yourShareCents: 1820,
      date: "2026-12-18",
    },
    {
      id: "e4",
      title: "Internet bill",
      groupName: "Flat 4B",
      paidBy: "Jonas",
      amountCents: 3996,
      yourShareCents: -999,
      date: "2026-12-15",
    },
  ],
  settlements: [
    { id: "s1", direction: "you-owe", person: "Sara", amountCents: 1820 },
    { id: "s2", direction: "owes-you", person: "Jonas", amountCents: 2125 },
    { id: "s3", direction: "owes-you", person: "Mia", amountCents: 2125 },
    { id: "s4", direction: "owes-you", person: "Ali", amountCents: 1820 },
  ],
};

export async function getDashboardData(): Promise<DashboardData> {
  return demo;
}

/** Totals for the stat cards, from the group balances. */
export function getTotals(data: DashboardData) {
  let owedToYou = 0;
  let youOwe = 0;
  for (const g of data.groups) {
    if (g.yourBalanceCents > 0) owedToYou += g.yourBalanceCents;
    else youOwe += -g.yourBalanceCents;
  }
  return { owedToYou, youOwe, net: owedToYou - youOwe };
}
