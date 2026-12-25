import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/PageHeader";
import { ApiStatus } from "@/features/health/ApiStatus";
import { DemoSettings, LiveSettings } from "@/features/settings/components/SettingsPanel";
import { config } from "@/lib/config";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader eyebrow="Settings" title="Settings" subtitle={config.authEnabled ? "Money and your account" : "Notifications, money and privacy"} />
      <ApiStatus />
      {config.authEnabled ? <LiveSettings /> : <DemoSettings />}
    </div>
  );
}
