"use client";

import { useCallback } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { LoadState } from "@/components/ui/LoadState";
import { getGroup } from "@/features/groups/api";
import type { GroupMember } from "@/features/groups/types";
import { useAppSession } from "@/features/session/AppSession";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatCents, parseEuros } from "@/lib/money";
import { useForm } from "@/lib/useForm";
import { useLoad } from "@/lib/useLoad";

import { createExpense, updateExpense } from "../api";
import {
  dateFromToday,
  initialValues,
  selectableMembers,
  toFormFields,
  toInput,
  typedShares,
  validateExpense,
  type ExpenseValues,
  type Prefill,
} from "../lib/expenseForm";
import type { Expense } from "../types";

type Props = {
  groupId: string;
  /** The expense to change. Without it: a new one. */
  expense?: Expense;
  /** For a new expense: what to start with. Give the form a new `key` when it changes. */
  prefill?: Prefill;
  onSaved: () => void;
  onCancel: () => void;
};

// Add or change an expense. Loads the group's members first.
export function ExpenseForm(props: Props) {
  const { me } = useAppSession();
  const { groupId } = props;
  const load = useCallback(() => getGroup(groupId), [groupId]);
  const { data: group, error, retry } = useLoad(load);
  if (!group || !me) return <LoadState error={error} retry={retry} />;
  return <Form {...props} members={selectableMembers(group.members, props.expense)} myId={me.id} />;
}

const labelClass = "text-xs font-semibold tracking-[0.12em] text-muted uppercase";

function Form({
  groupId,
  expense,
  prefill,
  onSaved,
  onCancel,
  members,
  myId,
}: Props & { members: GroupMember[]; myId: string }) {
  const { values, errors, formError, pending, field, set, onSubmit } = useForm<ExpenseValues>(
    initialValues(members, myId, expense, prefill),
    (v) => validateExpense(v, members),
    async (v) => {
      const input = toInput(v, members);
      try {
        await (expense
          ? updateExpense(groupId, expense.id, input)
          : createExpense(groupId, input));
      } catch (err) {
        if (!(err instanceof ApiError)) throw err;
        throw new ApiError(err.status, err.code, err.message, toFormFields(err.fields));
      }
      onSaved();
    },
  );
  const nameOf = (m: GroupMember) => (m.id === myId ? `${m.name} (you)` : m.name);
  const exact = values.splitType === "exact";

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormField label="What for" placeholder="Groceries" {...field("title")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Amount in €" inputMode="decimal" placeholder="12,50" {...field("amount")} />
        <FormField label="Date" type="date" max={dateFromToday(1)} {...field("date")} />
      </div>

      <label className="block space-y-1.5">
        <span className={labelClass}>Paid by</span>
        <select
          value={values.paidById}
          onChange={(e) => set("paidById", e.target.value)}
          className="block w-full rounded-xl border border-line bg-ocean-950 px-3.5 py-2.5 text-base text-ink outline-none focus:border-neon focus:ring-2 focus:ring-neon/25"
        >
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {nameOf(m)}
            </option>
          ))}
        </select>
        {errors.paidById ? <span className="text-sm text-danger">{errors.paidById}</span> : null}
      </label>

      <fieldset className="space-y-2">
        <legend className={labelClass}>Split</legend>
        <div className="flex gap-2 pt-1.5">
          {(["equal", "exact"] as const).map((type) => (
            <label
              key={type}
              className={cn(
                "flex-1 cursor-pointer rounded-xl border px-3 py-2 text-center text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-neon",
                values.splitType === type
                  ? "border-neon bg-cyan-300/20"
                  : "border-line bg-white/5 text-muted",
              )}
            >
              <input
                type="radio"
                name="splitType"
                className="sr-only"
                checked={values.splitType === type}
                onChange={() => set("splitType", type)}
              />
              {type === "equal" ? "Equally" : "Exact amounts"}
            </label>
          ))}
        </div>
        {members.map((m) =>
          exact ? (
            <FormField
              key={m.id}
              label={nameOf(m)}
              inputMode="decimal"
              placeholder="0,00"
              {...field(`share:${m.id}`)}
            />
          ) : (
            <label
              key={m.id}
              className="flex cursor-pointer items-center gap-3 rounded-xl bg-white/[0.03] p-3 text-sm"
            >
              <input
                type="checkbox"
                className="h-5 w-5 accent-cyan-400"
                checked={values[`in:${m.id}`] === "1"}
                onChange={(e) => set(`in:${m.id}`, e.target.checked ? "1" : "")}
              />
              <span className="min-w-0 break-words">{nameOf(m)}</span>
            </label>
          ),
        )}
        {exact ? <Remaining values={values} members={members} /> : null}
        {errors.split ? <p className="text-sm text-danger">{errors.split}</p> : null}
      </fieldset>

      {formError ? <Alert tone="error">{formError.message}</Alert> : null}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : expense ? "Save" : "Add expense"}
        </Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Remaining({ values, members }: { values: ExpenseValues; members: GroupMember[] }) {
  const total = parseEuros(values.amount);
  if (!total) return null;
  const sum = typedShares(values, members).reduce((s, x) => s + (x.amountCents ?? 0), 0);
  const left = total - sum;
  return (
    <p className="text-sm text-muted">
      {left === 0
        ? "Adds up to the total."
        : left > 0
          ? `${formatCents(left)} left to split.`
          : `${formatCents(-left)} too much.`}
    </p>
  );
}
