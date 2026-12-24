import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/PageHeader";
import { Amount } from "@/components/ui/Amount";
import { AvatarStack } from "@/components/ui/Avatar";
import { ComingSoonButton } from "@/components/ui/ComingSoonButton";
import { GroupsScreen } from "@/features/groups/components/GroupsScreen";
import { config } from "@/lib/config";
import { groupTotalSpent, myGroupBalance } from "@/lib/demo/balances";
import { expenses, groups, personById } from "@/lib/demo/data";
import { formatCents } from "@/lib/money";

export const metadata: Metadata = {
  title: "Groups",
};

export default function GroupsPage() {
  if (config.authEnabled) return <GroupsScreen />;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        eyebrow="Groups"
        title="Your groups"
        subtitle={`${groups.length} groups · share costs with flatmates, trips and teams`}
        action={<ComingSoonButton label="+ New group" message="Creating groups is coming soon." />}
      />

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => {
          const balance = myGroupBalance(g);
          const count = expenses.filter((e) => e.groupId === g.id).length;
          return (
            <li key={g.id}>
              <Link
                href={`/groups/${g.id}`}
                className="glass glow-edge group flex h-full flex-col rounded-2xl p-5 transition-transform duration-300 hover:-translate-y-1"
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    aria-hidden
                    className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-300/30 bg-cyan-300/10 text-2xl shadow-[0_0_18px_rgb(34_211_238/0.25)]"
                  >
                    {g.emoji}
                  </span>
                  <AvatarStack names={g.memberIds.map((id) => personById(id).name)} />
                </div>
                <h2 className="mt-4 text-lg font-semibold">{g.name}</h2>
                <p className="text-xs text-muted">
                  {g.memberIds.length} members · {count} expenses ·{" "}
                  {formatCents(groupTotalSpent(g))} spent
                </p>
                <div className="mt-5 flex items-end justify-between border-t border-white/10 pt-4">
                  <span className="text-xs text-muted">
                    {balance > 0 ? "Owed to you" : balance < 0 ? "You owe" : "All settled"}
                  </span>
                  <Amount cents={balance} className="font-display text-lg" />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
