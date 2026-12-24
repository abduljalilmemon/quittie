"use client";

import { Card } from "@/components/ui/Card";
import { LoadState } from "@/components/ui/LoadState";
import { getGroups } from "@/features/groups/api";
import { groupTotals } from "@/features/groups/lib/totals";
import { useLoad } from "@/lib/useLoad";

import { GroupList } from "./GroupList";
import { StatCards } from "./StatCards";

// The dashboard from GET /groups. Switch to GET /dashboard once the backend has it.
export function LiveDashboard() {
  const { data: groups, error, retry } = useLoad(getGroups);
  if (!groups) return <LoadState error={error} retry={retry} />;
  return (
    <>
      <StatCards {...groupTotals(groups)} />
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        <GroupList groups={groups} />
        <Card title="Recent activity">
          <p className="text-sm text-muted">Your expenses will show up here. Coming soon.</p>
        </Card>
      </div>
    </>
  );
}
