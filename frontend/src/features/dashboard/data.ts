// Dashboard data, built from the shared demo data in @/lib/demo.
// With login, ./api.ts loads the same shape from GET /dashboard.

import { myGroupBalance, myShareOf, myTotals, myTransfers } from "@/lib/demo/balances";
import {
  ME,
  displayName,
  expensesSorted,
  groupById,
  groups,
  personById,
} from "@/lib/demo/data";

import type { DashboardData } from "./types";

export async function getDashboardData(): Promise<DashboardData> {
  return {
    totals: myTotals(),
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      emoji: g.emoji,
      memberCount: g.memberIds.length,
      yourBalanceCents: myGroupBalance(g),
    })),
    recentExpenses: expensesSorted()
      .slice(0, 5)
      .map((e) => ({
        id: e.id,
        title: e.title,
        groupName: groupById(e.groupId)?.name ?? "",
        paidBy: displayName(e.paidBy),
        amountCents: e.amountCents,
        yourShareCents: myShareOf(e),
        date: e.date,
      })),
    settlements: myTransfers().map((t) => ({
      id: `${t.groupId}-${t.from}-${t.to}`,
      direction: t.from === ME ? "you-owe" : "owes-you",
      person: personById(t.from === ME ? t.to : t.from).name,
      personId: t.from === ME ? t.to : t.from,
      groupId: t.groupId,
      groupName: groupById(t.groupId)?.name ?? "",
      amountCents: t.amountCents,
    })),
  };
}
