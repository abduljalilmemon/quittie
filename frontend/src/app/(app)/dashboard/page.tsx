import type { Metadata } from "next";

import { DashboardHeader } from "@/features/dashboard/components/DashboardHeader";
import { GroupList } from "@/features/dashboard/components/GroupList";
import { RecentExpenses } from "@/features/dashboard/components/RecentExpenses";
import { SettleUp } from "@/features/dashboard/components/SettleUp";
import { StatCards } from "@/features/dashboard/components/StatCards";
import { getDashboardData, getTotals } from "@/features/dashboard/data";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const data = await getDashboardData();
  const totals = getTotals(data);

  return (
    <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6">
      <DashboardHeader userName={data.userName} />
      <StatCards {...totals} />
      <div className="grid gap-4 sm:gap-6 xl:grid-cols-5">
        <div className="space-y-4 sm:space-y-6 xl:col-span-3">
          <RecentExpenses expenses={data.recentExpenses} />
          <GroupList groups={data.groups} />
        </div>
        <div className="xl:col-span-2">
          <SettleUp settlements={data.settlements} />
        </div>
      </div>
    </div>
  );
}
