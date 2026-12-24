import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/PageHeader";
import { Amount } from "@/components/ui/Amount";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { ComingSoonButton } from "@/components/ui/ComingSoonButton";
import { ExpenseRow } from "@/features/expenses/components/ExpenseRow";
import { GroupScreen } from "@/features/groups/components/GroupScreen";
import { config } from "@/lib/config";
import { groupBalances, groupTotalSpent, simplifyGroup } from "@/lib/demo/balances";
import {
  ME,
  displayName,
  expenses,
  expensesSorted,
  groupById,
  groups,
  personById,
} from "@/lib/demo/data";
import { formatCents } from "@/lib/money";

export function generateStaticParams() {
  return groups.map((g) => ({ groupId: g.id }));
}

// Static, not the group's name: the page only renders after the login check in the browser.
export const metadata: Metadata = {
  title: "Group",
};

export default async function GroupPage({ params }: PageProps<"/groups/[groupId]">) {
  const { groupId } = await params;
  if (config.authEnabled) return <GroupScreen key={groupId} groupId={groupId} />;

  const group = groupById(groupId);
  if (!group) notFound();

  const balances = groupBalances(group);
  const transfers = simplifyGroup(group);
  const groupExpenses = expensesSorted(expenses.filter((e) => e.groupId === group.id));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link href="/groups" className="inline-flex text-sm text-accent hover:underline">
        ← All groups
      </Link>
      <PageHeader
        eyebrow="Group"
        title={
          <span className="flex items-center gap-3">
            <span aria-hidden>{group.emoji}</span>
            {group.name}
          </span>
        }
        subtitle={`${group.memberIds.length} members · ${formatCents(groupTotalSpent(group))} spent in total`}
        action={
          <>
            <ComingSoonButton
              label="Invite"
              variant="secondary"
              message="Invite links are coming soon."
            />
            <ComingSoonButton label="+ Expense" message="Adding expenses is coming soon." />
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="min-w-0 xl:col-span-3">
          <Card title="Expenses" action={<span className="text-xs text-muted">{groupExpenses.length}</span>}>
            <ul className="divide-y divide-white/5">
              {groupExpenses.map((e) => (
                <ExpenseRow key={e.id} expense={e} showGroup={false} />
              ))}
            </ul>
          </Card>
        </div>

        <div className="min-w-0 space-y-6 xl:col-span-2">
          <Card title="Balances">
            <ul className="space-y-2">
              {group.memberIds.map((id) => {
                const cents = balances.get(id) ?? 0;
                return (
                  <li key={id} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
                    <Avatar name={personById(id).name} size="sm" />
                    <span className="flex-1 text-sm font-medium">
                      {displayName(id)}
                      {id === ME ? <span className="ml-1 text-xs text-muted">(you)</span> : null}
                    </span>
                    <span className="text-right">
                      <span className="block text-[11px] text-muted">
                        {cents > 0 ? "gets back" : cents < 0 ? "owes" : "settled"}
                      </span>
                      <Amount cents={cents} />
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title="To settle this group">
            {transfers.length === 0 ? (
              <p className="text-sm text-muted">Everyone is settled up. 🎉</p>
            ) : (
              <ul className="space-y-2">
                {transfers.map((t) => (
                  <li
                    key={`${t.from}-${t.to}`}
                    className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] p-3 text-sm"
                  >
                    <span className="min-w-0">
                      <strong>{displayName(t.from)}</strong>
                      <span className="mx-1.5 text-accent">→</span>
                      <strong>{displayName(t.to)}</strong>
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
        </div>
      </div>
    </div>
  );
}
