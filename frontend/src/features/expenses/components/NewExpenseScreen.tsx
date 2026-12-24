"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadState } from "@/components/ui/LoadState";
import { getGroups } from "@/features/groups/api";
import { useLoad } from "@/lib/useLoad";

import { ExpenseForm } from "./ExpenseForm";

// /expenses/new?group=<id>: pick a group (if there is a choice), then fill in the form.
export function NewExpenseScreen() {
  const fromUrl = useSearchParams().get("group");
  return <NewExpense key={fromUrl ?? ""} fromUrl={fromUrl} />;
}

function NewExpense({ fromUrl }: { fromUrl: string | null }) {
  const router = useRouter();
  const { data: groups, error, retry } = useLoad(getGroups);
  const [picked, setPicked] = useState(fromUrl);
  const groupId = groups?.find((g) => g.id === picked)?.id ?? groups?.[0]?.id;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader eyebrow="Expenses" title="Add expense" />
      <Card>
        {!groups ? (
          <LoadState error={error} retry={retry} />
        ) : !groupId ? (
          <div className="space-y-4">
            <p className="text-sm text-muted">An expense belongs to a group. Create one first.</p>
            <ButtonLink href="/groups">Go to groups</ButtonLink>
          </div>
        ) : (
          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">
                Group
              </span>
              <select
                value={groupId}
                onChange={(e) => setPicked(e.target.value)}
                className="block w-full rounded-xl border border-line bg-ocean-950 px-3.5 py-2.5 text-base text-ink outline-none focus:border-neon focus:ring-2 focus:ring-neon/25"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.emoji} {g.name}
                  </option>
                ))}
              </select>
            </label>
            <ExpenseForm
              key={groupId}
              groupId={groupId}
              onSaved={() => router.push(`/groups/${groupId}`)}
              onCancel={() => router.back()}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
