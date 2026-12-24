import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/PageHeader";
import { ApiStatus } from "@/features/health/ApiStatus";
import { SettingsPanel } from "@/features/settings/components/SettingsPanel";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader eyebrow="Settings" title="Settings" subtitle="Notifications, money and privacy" />
      <ApiStatus />
      <SettingsPanel />
    </div>
  );
}
