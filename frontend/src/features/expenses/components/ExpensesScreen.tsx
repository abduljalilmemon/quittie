"use client";

import { useState } from "react";

import { PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { getGroups } from "@/features/groups/api";
import { cn } from "@/lib/cn";
import { useLoad } from "@/lib/useLoad";

import { ExpenseList } from "./ExpenseList";

// /expenses: the expenses of all your groups, or of the group you pick.
export function ExpensesScreen() {
  const { data: groups } = useLoad(getGroups);
  const [groupId, setGroupId] = useState<string | undefined>();
  const options = [
    { id: undefined, label: "All groups" },
    ...(groups ?? []).map((g) => ({ id: g.id, label: `${g.emoji} ${g.name}` })),
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow="Expenses"
        title="All expenses"
        subtitle="Tap one to see the shares, change it or delete it"
        action={
          <ButtonLink href={groupId ? `/expenses/new?group=${groupId}` : "/expenses/new"}>
            + Add expense
          </ButtonLink>
        }
      />
      <div className="flex gap-2 overflow-x-auto pb-1">
        {options.map((o) => (
          <button
            key={o.id ?? "all"}
            type="button"
            aria-pressed={groupId === o.id}
            onClick={() => setGroupId(o.id)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap",
              groupId === o.id
                ? "border-cyan-300/60 bg-cyan-300/15 text-ink"
                : "border-line bg-white/5 text-muted hover:text-ink",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      <ExpenseList key={groupId ?? "all"} groupId={groupId} />
    </div>
  );
}
