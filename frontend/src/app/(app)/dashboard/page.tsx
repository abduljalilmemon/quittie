import type { Metadata } from "next";

import { DashboardCards } from "@/features/dashboard/components/DashboardCards";
import { DashboardHeader } from "@/features/dashboard/components/DashboardHeader";
import { LiveDashboard } from "@/features/dashboard/components/LiveDashboard";
import { getDashboardData } from "@/features/dashboard/data";
import { config } from "@/lib/config";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6">
      <DashboardHeader />
      {config.authEnabled ? <LiveDashboard /> : <DashboardCards data={await getDashboardData()} />}
    </div>
  );
}
