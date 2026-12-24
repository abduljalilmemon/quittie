"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Amount } from "@/components/ui/Amount";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadState } from "@/components/ui/LoadState";
import { useLoad } from "@/lib/useLoad";

import { createGroup, getGroups } from "../api";
import { memberCountText } from "../lib/text";
import { GroupForm } from "./GroupForm";

// /groups: your groups from the API, and the form for a new one.
export function GroupsScreen() {
  const router = useRouter();
  const { data: groups, error, retry } = useLoad(getGroups);
  const [creating, setCreating] = useState(false);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        eyebrow="Groups"
        title="Your groups"
        subtitle="Share costs with flatmates, trips and teams"
        action={
          creating ? null : (
            <Button type="button" onClick={() => setCreating(true)}>
              + New group
            </Button>
          )
        }
      />

      {creating ? (
        <Card title="New group" className="max-w-xl">
          <GroupForm
            submitLabel="Create group"
            onCancel={() => setCreating(false)}
            onSave={async (input) => {
              const group = await createGroup(input);
              setCreating(false); // Next.js keeps this page's state for when you come back
              router.push(`/groups/${group.id}`);
            }}
          />
        </Card>
      ) : null}

      {!groups ? (
        <LoadState error={error} retry={retry} />
      ) : groups.length === 0 ? (
        <Card>
          <p className="text-sm text-muted">
            You have no groups yet. Create one, or open an invite link from a friend.
          </p>
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {groups.map((g) => (
            <li key={g.id}>
              <Link
                href={`/groups/${g.id}`}
                className="glass glow-edge flex h-full flex-col rounded-2xl p-5 transition-transform duration-300 hover:-translate-y-1"
              >
                <span
                  aria-hidden
                  className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-300/30 bg-cyan-300/10 text-2xl shadow-[0_0_18px_rgb(34_211_238/0.25)]"
                >
                  {g.emoji}
                </span>
                <h2 className="mt-4 text-lg font-semibold break-words">{g.name}</h2>
                <p className="text-xs text-muted">{memberCountText(g.memberCount)}</p>
                <div className="mt-5 flex items-end justify-between border-t border-white/10 pt-4">
                  <span className="text-xs text-muted">
                    {g.yourBalanceCents > 0
                      ? "Owed to you"
                      : g.yourBalanceCents < 0
                        ? "You owe"
                        : "All settled"}
                  </span>
                  <Amount cents={g.yourBalanceCents} className="font-display text-lg" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
