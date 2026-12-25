"use client";

import Link from "next/link";

import { Amount } from "@/components/ui/Amount";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import type { Balance, Person, Transfer } from "@/features/expenses/types";
import { useAppSession } from "@/features/session/AppSession";
import { formatCents } from "@/lib/money";

// Who is up or down in a group, and the fewest payments that settle it.
export function GroupMoney({ balances, transfers }: { balances: Balance[]; transfers: Transfer[] }) {
  const { me } = useAppSession();
  const nameOf = (p: Person) => (p.id === me?.id ? "You" : p.name);

  return (
    <>
      <Card title="Balances">
        <ul className="space-y-2">
          {balances.map(({ user, balanceCents }) => (
            <li key={user.id} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
              <Avatar name={user.name} size="sm" />
              <span className="min-w-0 flex-1 text-sm font-medium break-words">
                {user.name}
                {user.id === me?.id ? <span className="ml-1 text-xs text-muted">(you)</span> : null}
              </span>
              <span className="text-right">
                <span className="block text-[11px] text-muted">
                  {balanceCents > 0 ? "gets back" : balanceCents < 0 ? "owes" : "settled"}
                </span>
                <Amount cents={balanceCents} />
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="To settle this group">
        {transfers.length === 0 ? (
          <p className="text-sm text-muted">Everyone is settled up. 🎉</p>
        ) : (
          <ul className="space-y-2">
            {transfers.map((t) => (
              <li
                key={`${t.from.id}-${t.to.id}`}
                className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] p-3 text-sm"
              >
                <span className="min-w-0 break-words">
                  <strong>{nameOf(t.from)}</strong>
                  <span className="mx-1.5 text-accent">→</span>
                  <strong>{nameOf(t.to)}</strong>
                </span>
                <span className="font-semibold">{formatCents(t.amountCents)}</span>
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/settle-up"
          className="mt-4 inline-flex text-sm font-semibold text-accent hover:underline"
        >
          Go to settle up →
        </Link>
      </Card>
    </>
  );
}
