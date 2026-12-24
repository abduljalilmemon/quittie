import Link from "next/link";

import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { formatCents, formatSignedCents } from "@/lib/money";

import type { Expense } from "../types";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" });

export function RecentExpenses({ expenses }: { expenses: Expense[] }) {
  return (
    <Card
      title="Recent activity"
      action={
        <Link href="/expenses" className="text-xs font-semibold text-accent hover:underline">
          View all
        </Link>
      }
    >
      {expenses.length === 0 ? <p className="text-sm text-muted">No expenses yet.</p> : null}
      <ul className="divide-y divide-white/5">
        {expenses.map((e) => {
          const [day, month] = dateFormat.format(new Date(`${e.date}T12:00:00`)).split(" ");
          return (
            <li key={e.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-ocean-950/40 leading-none">
                <span className="font-display text-sm font-bold">{day}</span>
                <span className="mt-0.5 text-[10px] text-muted uppercase">{month}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{e.title}</span>
                <span className="block truncate text-xs text-muted">
                  {e.paidBy} paid {formatCents(e.amountCents)} · {e.groupName}
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 text-sm font-semibold",
                  e.yourShareCents >= 0 ? "text-emerald-300" : "text-rose-300",
                )}
              >
                {formatSignedCents(e.yourShareCents)}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
