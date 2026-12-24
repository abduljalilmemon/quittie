import type { Metadata } from "next";

import { DashboardHeader } from "@/features/dashboard/components/DashboardHeader";
import { LiveDashboard } from "@/features/dashboard/components/LiveDashboard";
import { GroupList } from "@/features/dashboard/components/GroupList";
import { RecentExpenses } from "@/features/dashboard/components/RecentExpenses";
import { SettleUp } from "@/features/dashboard/components/SettleUp";
import { StatCards } from "@/features/dashboard/components/StatCards";
import { getDashboardData, getTotals } from "@/features/dashboard/data";
import { config } from "@/lib/config";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  if (config.authEnabled) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6">
        <DashboardHeader />
        <LiveDashboard />
      </div>
    );
  }

  const data = await getDashboardData();
  const totals = getTotals();

  return (
    <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6">
      <DashboardHeader />
      <StatCards {...totals} />
      <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-5">
        <div className="min-w-0 space-y-4 sm:space-y-6 xl:col-span-3">
          <RecentExpenses expenses={data.recentExpenses} />
          <GroupList groups={data.groups} />
        </div>
        <div className="min-w-0 xl:col-span-2">
          <SettleUp settlements={data.settlements} />
        </div>
      </div>
    </div>
  );
}
