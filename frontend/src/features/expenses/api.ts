import { apiFetch } from "@/lib/api";

import type { Balance, Expense, ExpenseInput, ExpensePage, Person, Transfer } from "./types";

export type PersonResponse = { id: string; name: string; deleted?: boolean };

export type ExpenseResponse = {
  id: string;
  group: { id: string; name: string };
  title: string;
  amount_cents: number;
  date: string;
  paid_by: PersonResponse;
  split_type: "equal" | "exact";
  shares: { user: PersonResponse; amount_cents: number }[];
  your_net_cents: number;
  created_by: PersonResponse;
  created_at: string;
};

export type TransferResponse = {
  from_user: PersonResponse;
  to_user: PersonResponse;
  amount_cents: number;
};

export const toPerson = (r: PersonResponse): Person => ({
  id: r.id,
  name: r.name,
  deleted: r.deleted ?? false,
});

export const toExpense = (r: ExpenseResponse): Expense => ({
  id: r.id,
  group: r.group,
  title: r.title,
  amountCents: r.amount_cents,
  date: r.date,
  paidBy: toPerson(r.paid_by),
  splitType: r.split_type,
  shares: r.shares.map((s) => ({ user: toPerson(s.user), amountCents: s.amount_cents })),
  yourNetCents: r.your_net_cents,
  createdBy: toPerson(r.created_by),
});

export const toTransfer = (r: TransferResponse): Transfer => ({
  from: toPerson(r.from_user),
  to: toPerson(r.to_user),
  amountCents: r.amount_cents,
});

const toBody = (input: ExpenseInput) => ({
  title: input.title,
  amount_cents: input.amountCents,
  date: input.date,
  paid_by_id: input.paidById,
  split:
    input.split.type === "equal"
      ? { type: "equal", participant_ids: input.split.participantIds }
      : {
          type: "exact",
          shares: input.split.shares.map((s) => ({
            user_id: s.userId,
            amount_cents: s.amountCents,
          })),
        },
});

const groupPath = (groupId: string) => `/groups/${encodeURIComponent(groupId)}`;
const expensePath = (groupId: string, id: string) =>
  `${groupPath(groupId)}/expenses/${encodeURIComponent(id)}`;

/** Newest first: of one group, or of all your groups. */
export async function getExpenses({
  groupId,
  cursor,
}: { groupId?: string; cursor?: string } = {}): Promise<ExpensePage> {
  const path = groupId ? `${groupPath(groupId)}/expenses` : "/expenses";
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  const r = await apiFetch<{ items: ExpenseResponse[]; next_cursor: string | null }>(path + query);
  return { items: r.items.map(toExpense), nextCursor: r.next_cursor };
}

export async function createExpense(groupId: string, input: ExpenseInput): Promise<Expense> {
  const path = `${groupPath(groupId)}/expenses`;
  return toExpense(await apiFetch<ExpenseResponse>(path, { method: "POST", body: toBody(input) }));
}

export async function updateExpense(
  groupId: string,
  id: string,
  input: ExpenseInput,
): Promise<Expense> {
  const path = expensePath(groupId, id);
  return toExpense(await apiFetch<ExpenseResponse>(path, { method: "PUT", body: toBody(input) }));
}

export async function deleteExpense(groupId: string, id: string): Promise<void> {
  await apiFetch<void>(expensePath(groupId, id), { method: "DELETE" });
}

export async function getBalances(groupId: string): Promise<Balance[]> {
  const r = await apiFetch<{ items: { user: PersonResponse; balance_cents: number }[] }>(
    `${groupPath(groupId)}/balances`,
  );
  return r.items.map((b) => ({ user: toPerson(b.user), balanceCents: b.balance_cents }));
}

/** The fewest payments that settle the group. */
export async function getTransfers(groupId: string): Promise<Transfer[]> {
  const r = await apiFetch<{ items: TransferResponse[] }>(`${groupPath(groupId)}/transfers`);
  return r.items.map(toTransfer);
}
