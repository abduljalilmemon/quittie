// Balance and settle-up maths for the demo data. Integer cents only.
// Rule (docs/money-rules.md): an uneven split gives the leftover cents,
// 1 each, to the first members sorted by member id.

import { ME, expenses, groups, type Expense, type Group } from "./data";

/** How much each person owes for one expense. Shares always add up to the amount. */
export function splitEqually(expense: Expense): Map<string, number> {
  const ids = [...expense.splitBetween].sort();
  const base = Math.floor(expense.amountCents / ids.length);
  let leftover = expense.amountCents - base * ids.length;
  const shares = new Map<string, number>();
  for (const id of ids) {
    shares.set(id, base + (leftover > 0 ? 1 : 0));
    if (leftover > 0) leftover -= 1;
  }
  return shares;
}

/** Your share of one expense: positive if it is owed to you, negative if you owe. */
export function myShareOf(expense: Expense): number {
  const share = splitEqually(expense).get(ME) ?? 0;
  const paid = expense.paidBy === ME ? expense.amountCents : 0;
  return paid - share;
}

/** Net balance per member of a group: paid minus share. Adds up to 0. */
export function groupBalances(group: Group): Map<string, number> {
  const balances = new Map<string, number>(group.memberIds.map((id) => [id, 0]));
  for (const e of expenses.filter((x) => x.groupId === group.id)) {
    balances.set(e.paidBy, (balances.get(e.paidBy) ?? 0) + e.amountCents);
    for (const [id, share] of splitEqually(e)) {
      balances.set(id, (balances.get(id) ?? 0) - share);
    }
  }
  return balances;
}

export function myGroupBalance(group: Group): number {
  return groupBalances(group).get(ME) ?? 0;
}

export function groupTotalSpent(group: Group): number {
  return expenses.filter((e) => e.groupId === group.id).reduce((s, e) => s + e.amountCents, 0);
}

export type Transfer = {
  groupId: string;
  from: string;
  to: string;
  amountCents: number;
};

/**
 * Fewest payments to settle a group: repeatedly let the biggest debtor pay
 * the biggest creditor. Ties are broken by member id so the result is stable.
 */
export function simplifyGroup(group: Group): Transfer[] {
  const debtors: [string, number][] = [];
  const creditors: [string, number][] = [];
  for (const [id, cents] of groupBalances(group)) {
    if (cents < 0) debtors.push([id, -cents]);
    if (cents > 0) creditors.push([id, cents]);
  }
  const byAmount = (a: [string, number], b: [string, number]) =>
    b[1] - a[1] || a[0].localeCompare(b[0]);

  const transfers: Transfer[] = [];
  while (debtors.length && creditors.length) {
    debtors.sort(byAmount);
    creditors.sort(byAmount);
    const d = debtors[0];
    const c = creditors[0];
    const amount = Math.min(d[1], c[1]);
    transfers.push({ groupId: group.id, from: d[0], to: c[0], amountCents: amount });
    d[1] -= amount;
    c[1] -= amount;
    if (d[1] === 0) debtors.shift();
    if (c[1] === 0) creditors.shift();
  }
  return transfers;
}

export function allTransfers(): Transfer[] {
  return groups.flatMap(simplifyGroup);
}

/** Transfers you are part of: you pay someone, or someone pays you. */
export function myTransfers(): Transfer[] {
  return allTransfers().filter((t) => t.from === ME || t.to === ME);
}

/** Totals for the stat cards. */
export function myTotals() {
  let owedToYou = 0;
  let youOwe = 0;
  for (const g of groups) {
    const b = myGroupBalance(g);
    if (b > 0) owedToYou += b;
    else youOwe += -b;
  }
  return { owedToYou, youOwe, net: owedToYou - youOwe };
}
