// The expense form's values, checks and conversion. All values are text, as typed.
// Per member: "in:<id>" is "1" if they share an equal split, "share:<id>" is their exact amount.

import type { GroupMember } from "@/features/groups/types";
import { centsToInput, parseEuros } from "@/lib/money";
import type { FieldErrors } from "@/lib/useForm";

import type { Expense, ExpenseInput } from "../types";

export type ExpenseValues = Record<string, string>;

const pad = (n: number) => String(n).padStart(2, "0");

/** Today in the user's time zone, plus some days: "2026-12-20". */
export function dateFromToday(days = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Deleted users can't be added, but stay on an expense they are already on. */
export function selectableMembers(members: GroupMember[], expense?: Expense): GroupMember[] {
  const onIt = new Set(expense ? [expense.paidBy.id, ...expense.shares.map((s) => s.user.id)] : []);
  return members.filter((m) => !m.deleted || onIt.has(m.id));
}

/** What a new expense starts with, for example from a receipt. Null: leave it to the user. */
export type Prefill = { title: string | null; amountCents: number | null; date: string | null };

export function initialValues(
  members: GroupMember[],
  myId: string,
  expense?: Expense,
  prefill?: Prefill,
): ExpenseValues {
  const amountCents = expense?.amountCents ?? prefill?.amountCents;
  const values: ExpenseValues = {
    title: expense?.title ?? prefill?.title ?? "",
    amount: amountCents ? centsToInput(amountCents) : "",
    date: expense?.date ?? prefill?.date ?? dateFromToday(),
    paidById: expense?.paidBy.id ?? myId,
    splitType: expense?.splitType ?? "equal",
  };
  for (const m of members) {
    const share = expense?.shares.find((s) => s.user.id === m.id);
    values[`in:${m.id}`] = !expense || share ? "1" : "";
    values[`share:${m.id}`] =
      share && expense?.splitType === "exact" ? centsToInput(share.amountCents) : "";
  }
  return values;
}

/** Exact shares that were typed in; null for one that isn't an amount. */
export function typedShares(values: ExpenseValues, members: GroupMember[]) {
  return members
    .filter((m) => values[`share:${m.id}`].trim())
    .map((m) => ({ userId: m.id, amountCents: parseEuros(values[`share:${m.id}`]) }));
}

export function validateExpense(
  values: ExpenseValues,
  members: GroupMember[],
): FieldErrors<ExpenseValues> {
  const errors: FieldErrors<ExpenseValues> = {};
  const titleLength = [...values.title.trim()].length;
  if (!titleLength) errors.title = "Enter what it was for.";
  else if (titleLength > 100) errors.title = "Use at most 100 characters.";
  const amount = parseEuros(values.amount);
  if (!amount) errors.amount = "Enter an amount like 12,50.";
  if (!values.date) errors.date = "Pick a date.";
  else if (values.date > dateFromToday(1)) errors.date = "Can't be more than 1 day in the future.";

  if (values.splitType === "equal") {
    if (!members.some((m) => values[`in:${m.id}`])) errors.split = "Pick at least one person.";
    return errors;
  }
  const shares = typedShares(values, members);
  for (const s of shares) {
    if (s.amountCents === null) errors[`share:${s.userId}`] = "Enter an amount like 12,50.";
  }
  const sum = shares.reduce((total, s) => total + (s.amountCents ?? 0), 0);
  if (amount && shares.every((s) => s.amountCents !== null) && sum !== amount) {
    errors.split = "The shares must add up to the total.";
  }
  return errors;
}

/** Call only with values that passed validateExpense. */
export function toInput(values: ExpenseValues, members: GroupMember[]): ExpenseInput {
  return {
    title: values.title.trim(),
    amountCents: parseEuros(values.amount) ?? 0,
    date: values.date,
    paidById: values.paidById,
    split:
      values.splitType === "equal"
        ? {
            type: "equal",
            participantIds: members.filter((m) => values[`in:${m.id}`]).map((m) => m.id),
          }
        : {
            type: "exact",
            shares: typedShares(values, members).map((s) => ({
              userId: s.userId,
              amountCents: s.amountCents ?? 0,
            })),
          },
  };
}

const FORM_NAMES: Record<string, string> = { amount_cents: "amount", paid_by_id: "paidById" };

/** The API's field names (amount_cents, split.equal.participant_ids) as the form's. */
export function toFormFields(fields: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(fields).map(([name, message]) => [
      name.startsWith("split") ? "split" : (FORM_NAMES[name] ?? name),
      message,
    ]),
  );
}
