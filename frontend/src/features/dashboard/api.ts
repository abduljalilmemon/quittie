import { toExpense, toTransfer, type ExpenseResponse, type TransferResponse } from "@/features/expenses/api";
import { toGroupSummary, type GroupSummaryResponse } from "@/features/groups/api";
import { apiFetch } from "@/lib/api";

import type { DashboardData } from "./types";

type DashboardResponse = {
  user: { id: string; name: string };
  totals: { owed_to_you_cents: number; you_owe_cents: number; net_cents: number };
  groups: GroupSummaryResponse[];
  recent_expenses: ExpenseResponse[];
  transfers: (TransferResponse & { group: { id: string; name: string } })[];
};

/** GET /dashboard, in the shapes of the dashboard cards (docs/api.md, "Frontend mapping"). */
export async function getDashboard(): Promise<DashboardData> {
  const r = await apiFetch<DashboardResponse>("/dashboard");
  const myId = r.user.id;
  return {
    totals: {
      owedToYou: r.totals.owed_to_you_cents,
      youOwe: r.totals.you_owe_cents,
      net: r.totals.net_cents,
    },
    groups: r.groups.map(toGroupSummary),
    recentExpenses: r.recent_expenses.map(toExpense).map((e) => ({
      id: e.id,
      title: e.title,
      groupName: e.group.name,
      paidBy: e.paidBy.id === myId ? "You" : e.paidBy.name,
      amountCents: e.amountCents,
      yourShareCents: e.yourNetCents,
      date: e.date,
    })),
    settlements: r.transfers.map((item) => {
      const t = toTransfer(item);
      const youOwe = t.from.id === myId;
      return {
        id: `${item.group.id}-${t.from.id}-${t.to.id}`,
        direction: youOwe ? "you-owe" : "owes-you",
        person: (youOwe ? t.to : t.from).name,
        personId: (youOwe ? t.to : t.from).id,
        groupId: item.group.id,
        groupName: item.group.name,
        amountCents: t.amountCents,
      };
    }),
  };
}
