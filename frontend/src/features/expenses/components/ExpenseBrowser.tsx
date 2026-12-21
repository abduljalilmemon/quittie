"use client";

import { useMemo, useState } from "react";

import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { myShareOf } from "@/lib/demo/balances";
import { categoryLabels, expensesSorted, groups, type ExpenseCategory } from "@/lib/demo/data";
import { formatCents } from "@/lib/money";

import { ExpenseRow } from "./ExpenseRow";

const chip =
  "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap";
const chipOn =
  "border-cyan-300/60 bg-cyan-300/15 text-ink shadow-[0_0_14px_rgb(34_211_238/0.3)]";
const chipOff = "border-line bg-white/5 text-muted hover:text-ink";

// All expenses with a search box, a group filter and a category filter.
export function ExpenseBrowser() {
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState<string | "all">("all");
  const [category, setCategory] = useState<ExpenseCategory | "all">("all");

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return expensesSorted().filter(
      (e) =>
        (groupId === "all" || e.groupId === groupId) &&
        (category === "all" || e.category === category) &&
        (!q || e.title.toLowerCase().includes(q)),
    );
  }, [query, groupId, category]);

  const total = list.reduce((s, e) => s + e.amountCents, 0);
  const mine = list.reduce((s, e) => s + myShareOf(e), 0);

  return (
    <div className="space-y-4">
      <div className="glass rounded-2xl p-4 sm:p-5">
        <label htmlFor="expense-search" className="sr-only">
          Search expenses
        </label>
        <input
          id="expense-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search expenses…"
          className="block w-full rounded-xl border border-line bg-ocean-950/40 px-3.5 py-2.5 text-base text-ink outline-none placeholder:text-muted/60 focus:border-neon focus:ring-2 focus:ring-neon/25"
        />
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            className={cn(chip, groupId === "all" ? chipOn : chipOff)}
            onClick={() => setGroupId("all")}
          >
            All groups
          </button>
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              className={cn(chip, groupId === g.id ? chipOn : chipOff)}
              onClick={() => setGroupId(g.id)}
            >
              {g.emoji} {g.name}
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            className={cn(chip, category === "all" ? chipOn : chipOff)}
            onClick={() => setCategory("all")}
          >
            All categories
          </button>
          {(Object.keys(categoryLabels) as ExpenseCategory[]).map((c) => (
            <button
              key={c}
              type="button"
              className={cn(chip, category === c ? chipOn : chipOff)}
              onClick={() => setCategory(c)}
            >
              {categoryLabels[c].icon} {categoryLabels[c].label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="glass rounded-2xl p-4">
          <p className="text-[10px] font-semibold tracking-[0.15em] text-muted uppercase">Total spent</p>
          <p className="mt-1 font-display text-lg font-bold sm:text-2xl">{formatCents(total)}</p>
        </div>
        <div className="glass rounded-2xl p-4">
          <p className="text-[10px] font-semibold tracking-[0.15em] text-muted uppercase">Your net</p>
          <p
            className={cn(
              "mt-1 font-display text-lg font-bold sm:text-2xl",
              mine >= 0 ? "text-emerald-300" : "text-rose-300",
            )}
          >
            {mine >= 0 ? "+" : "−"}
            {formatCents(Math.abs(mine))}
          </p>
        </div>
      </div>

      <Card title="Expenses" action={<span className="text-xs text-muted">{list.length} shown</span>}>
        {list.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No expenses match your filters.</p>
        ) : (
          <ul className="divide-y divide-white/5">
            {list.map((e) => (
              <ExpenseRow key={e.id} expense={e} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
