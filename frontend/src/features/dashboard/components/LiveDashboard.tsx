"use client";

import { LoadState } from "@/components/ui/LoadState";
import { useLoad } from "@/lib/useLoad";

import { getDashboard } from "../api";
import { DashboardCards } from "./DashboardCards";

export function LiveDashboard() {
  const { data, error, retry } = useLoad(getDashboard);
  return data ? <DashboardCards data={data} /> : <LoadState error={error} retry={retry} />;
}
