import type { DashboardData } from "../types";
import { GroupList } from "./GroupList";
import { RecentExpenses } from "./RecentExpenses";
import { SettleUp } from "./SettleUp";
import { StatCards } from "./StatCards";

export function DashboardCards({ data }: { data: DashboardData }) {
  return (
    <>
      <StatCards {...data.totals} />
      <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-5">
        <div className="min-w-0 space-y-4 sm:space-y-6 xl:col-span-3">
          <RecentExpenses expenses={data.recentExpenses} />
          <GroupList groups={data.groups} />
        </div>
        <div className="min-w-0 xl:col-span-2">
          <SettleUp settlements={data.settlements} />
        </div>
      </div>
    </>
  );
}
