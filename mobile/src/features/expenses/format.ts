import type { Expense, SplitType } from "@/api/types";
import { formatCents } from "@/lib/money";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The phone's calendar date as "2026-12-20", the format of Expense.date. */
export function localDate(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "Today", "Yesterday", "20 Dec", or "20 Dec 2025" for another year. */
export function dayLabel(date: string, now: Date = new Date()): string {
  if (date === localDate(now)) return "Today";
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (date === localDate(yesterday)) return "Yesterday";
  const [year, month, day] = date.split("-").map(Number);
  const text = `${day} ${MONTHS[(month ?? 1) - 1]}`;
  return year === now.getFullYear() ? text : `${text} ${year}`;
}

/** Expenses in order, cut into runs of the same date (the list is sorted by date already). */
export function byDay(expenses: Expense[]): { date: string; items: Expense[] }[] {
  const days: { date: string; items: Expense[] }[] = [];
  for (const expense of expenses) {
    const last = days[days.length - 1];
    if (last && last.date === expense.date) last.items.push(expense);
    else days.push({ date: expense.date, items: [expense] });
  }
  return days;
}

/** "You paid 64,20 €" or "Jonas paid 22,60 €". */
export function paidText(expense: Expense, meId: string | undefined): string {
  const who = expense.paid_by.id === meId ? "You" : expense.paid_by.name;
  return `${who} paid ${formatCents(expense.amount_cents)}`;
}

/** Whether you paid or have a share: if not, the expense doesn't change your balance. */
export function involvesYou(expense: Expense, meId: string | undefined): boolean {
  return expense.paid_by.id === meId || expense.shares.some((share) => share.user.id === meId);
}

const SPLIT_LABELS: Record<SplitType, string> = {
  equal: "Split equally",
  exact: "Split by exact amounts",
  shares: "Split by shares",
};

/** Unknown future types read as a plain split instead of breaking the screen. */
export function splitLabel(type: string): string {
  return SPLIT_LABELS[type as SplitType] ?? "Split";
}
