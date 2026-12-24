import type { Metadata } from "next";
import { Suspense } from "react";

import { JoinPanel } from "@/features/groups/components/JoinPanel";

// The URL holds the invite token: don't send it to other sites or list it in search engines.
export const metadata: Metadata = {
  title: "Join a group",
  referrer: "no-referrer",
  robots: { index: false },
};

export default function JoinPage() {
  return (
    // The panel reads the token from the URL, so it renders in the browser.
    <Suspense fallback={<div className="h-48 animate-pulse rounded-xl bg-white/5" />}>
      <JoinPanel />
    </Suspense>
  );
}
