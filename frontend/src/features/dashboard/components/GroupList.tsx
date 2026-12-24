import Link from "next/link";

import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/money";
import { memberCountText } from "@/features/groups/lib/text";
import type { GroupSummary } from "@/features/groups/types";

function BalanceText({ cents }: { cents: number }) {
  if (cents === 0) return <span className="text-xs text-muted">Settled up</span>;
  const owed = cents > 0;
  return (
    <span className="text-right">
      <span className="block text-[11px] text-muted">{owed ? "owes you" : "you owe"}</span>
      <span className={cn("font-semibold", owed ? "text-emerald-300" : "text-rose-300")}>
        {formatCents(Math.abs(cents))}
      </span>
    </span>
  );
}

export function GroupList({ groups }: { groups: GroupSummary[] }) {
  return (
    <Card
      title="Your groups"
      action={
        <Link href="/groups" className="text-xs font-semibold text-accent hover:underline">
          View all
        </Link>
      }
    >
      {groups.length === 0 ? (
        <p className="text-sm text-muted">No groups yet. Create one under “View all”.</p>
      ) : null}
      <ul className="space-y-2">
        {groups.map((g) => (
          <li key={g.id}>
            <Link
              href={`/groups/${g.id}`}
              className="flex items-center gap-3 rounded-xl border border-transparent bg-white/[0.03] p-3 transition-colors hover:border-line hover:bg-cyan-300/5"
            >
            <span
              aria-hidden
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-ocean-950/40 text-lg"
            >
              {g.emoji}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{g.name}</span>
              <span className="text-xs text-muted">{memberCountText(g.memberCount)}</span>
            </span>
            <BalanceText cents={g.yourBalanceCents} />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
