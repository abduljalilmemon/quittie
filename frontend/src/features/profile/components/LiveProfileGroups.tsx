"use client";

import Link from "next/link";

import { Card } from "@/components/ui/Card";
import { LoadState } from "@/components/ui/LoadState";
import { getGroups } from "@/features/groups/api";
import { memberCountText } from "@/features/groups/lib/text";
import { useLoad } from "@/lib/useLoad";

export function LiveProfileGroups() {
  const { data: groups, error, retry } = useLoad(getGroups);
  return (
    <Card title="Your groups">
      {!groups ? (
        <LoadState error={error} retry={retry} />
      ) : groups.length === 0 ? (
        <p className="text-sm text-muted">No groups yet.</p>
      ) : (
        <ul className="space-y-2">
          {groups.map((g) => (
            <li key={g.id}>
              <Link
                href={`/groups/${g.id}`}
                className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3 text-sm hover:bg-cyan-300/5"
              >
                <span aria-hidden>{g.emoji}</span>
                <span className="min-w-0 flex-1 font-medium break-words">{g.name}</span>
                <span className="text-xs text-muted">{memberCountText(g.memberCount)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
