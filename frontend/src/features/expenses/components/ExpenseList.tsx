"use client";

import { useCallback, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Amount } from "@/components/ui/Amount";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadState } from "@/components/ui/LoadState";
import { useAppSession } from "@/features/session/AppSession";
import { formatCents } from "@/lib/money";
import { useLoad } from "@/lib/useLoad";

import { deleteExpense, getExpenses } from "../api";
import type { Expense, Person } from "../types";
import { ExpenseForm } from "./ExpenseForm";

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" });
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" });
const asDate = (date: string) => new Date(`${date}T12:00:00`);

// Expenses from the API, of one group or of all your groups. Open one to change or delete it.
export function ExpenseList({ groupId, onChanged }: { groupId?: string; onChanged?: () => void }) {
  const load = useCallback(() => getExpenses({ groupId }), [groupId]);
  const { data, error, retry, setData } = useLoad(load);
  const [openId, setOpenId] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);

  const loadMore = async (cursor: string) => {
    setLoadingMore(true);
    setMoreError(null);
    try {
      const next = await getExpenses({ groupId, cursor });
      // Only add it to the list it belongs to: a reload may have replaced the list meanwhile.
      setData((d) =>
        d?.nextCursor === cursor
          ? { items: [...d.items, ...next.items], nextCursor: next.nextCursor }
          : d,
      );
    } catch (err) {
      setMoreError((err as Error).message);
    } finally {
      setLoadingMore(false);
    }
  };

  const changed = () => {
    setOpenId(null);
    retry();
    onChanged?.();
  };

  return (
    <Card title="Expenses">
      {!data ? (
        <LoadState error={error} retry={retry} />
      ) : data.items.length === 0 ? (
        <p className="text-sm text-muted">No expenses yet.</p>
      ) : (
        <ul className="divide-y divide-white/5">
          {data.items.map((e) => (
            <ExpenseItem
              key={e.id}
              expense={e}
              showGroup={!groupId}
              open={openId === e.id}
              onToggle={() => setOpenId(openId === e.id ? null : e.id)}
              onChanged={changed}
            />
          ))}
        </ul>
      )}
      {data?.nextCursor ? (
        <div className="mt-4 space-y-3">
          {moreError ? <Alert tone="error">{moreError}</Alert> : null}
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            disabled={loadingMore}
            onClick={() => loadMore(data.nextCursor!)}
          >
            {loadingMore ? "Loading…" : "Show more"}
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

function ExpenseItem({
  expense: e,
  showGroup,
  open,
  onToggle,
  onChanged,
}: {
  expense: Expense;
  showGroup: boolean;
  open: boolean;
  onToggle: () => void;
  onChanged: () => void;
}) {
  const { me } = useAppSession();
  const nameOf = (p: Person) => (p.id === me?.id ? "You" : p.name);
  const involved = e.paidBy.id === me?.id || e.shares.some((s) => s.user.id === me?.id);
  const [day, month] = dayFormat.format(asDate(e.date)).split(" ");

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-xl text-left"
      >
        <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-ocean-950/40 leading-none">
          <span className="font-display text-sm font-bold">{day}</span>
          <span className="mt-0.5 text-[10px] text-muted uppercase">{month}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{e.title}</span>
          <span className="block truncate text-xs text-muted">
            {nameOf(e.paidBy)} paid {formatCents(e.amountCents)}
            {showGroup ? ` · ${e.group.name}` : ""}
          </span>
        </span>
        <span className="shrink-0 text-right">
          {involved ? (
            <>
              <span className="block text-[10px] text-muted">
                {e.yourNetCents > 0 ? "you lent" : e.yourNetCents < 0 ? "you borrowed" : "even"}
              </span>
              <Amount cents={e.yourNetCents} className="text-sm" />
            </>
          ) : (
            <span className="text-xs text-muted">not involved</span>
          )}
        </span>
      </button>
      {open ? <ExpenseDetails expense={e} nameOf={nameOf} onChanged={onChanged} /> : null}
    </li>
  );
}

function ExpenseDetails({
  expense: e,
  nameOf,
  onChanged,
}: {
  expense: Expense;
  nameOf: (p: Person) => string;
  onChanged: () => void;
}) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setPending(true);
    setError(null);
    try {
      await deleteExpense(e.group.id, e.id);
      onChanged();
    } catch (err) {
      setError((err as Error).message);
      setPending(false);
    }
  };

  return (
    <div className="mt-3 space-y-4 rounded-xl border border-line bg-ocean-950/40 p-4">
      {mode === "edit" ? (
        <ExpenseForm
          groupId={e.group.id}
          expense={e}
          onSaved={onChanged}
          onCancel={() => setMode("view")}
        />
      ) : (
        <>
          <p className="text-xs break-words text-muted">
            {dateFormat.format(asDate(e.date))} · added by {nameOf(e.createdBy)}
          </p>
          <ul className="space-y-1 text-sm">
            {e.shares.map((s) => (
              <li key={s.user.id} className="flex justify-between gap-3">
                <span className="min-w-0 break-words">{nameOf(s.user)}</span>
                <span className="tabular-nums">{formatCents(s.amountCents)}</span>
              </li>
            ))}
          </ul>
          {error ? <Alert tone="error">{error}</Alert> : null}
          {mode === "delete" ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm">Delete it for everyone?</span>
              <Button type="button" disabled={pending} onClick={remove}>
                {pending ? "Deleting…" : "Yes, delete"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={pending}
                onClick={() => setMode("view")}
              >
                Keep it
              </Button>
            </div>
          ) : (
            <div className="flex gap-3">
              <Button type="button" variant="secondary" onClick={() => setMode("edit")}>
                Change
              </Button>
              <Button type="button" variant="secondary" onClick={() => setMode("delete")}>
                Delete
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
