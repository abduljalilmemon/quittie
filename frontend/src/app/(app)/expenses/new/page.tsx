import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { NewExpenseScreen } from "@/features/expenses/components/NewExpenseScreen";
import { config } from "@/lib/config";

export const metadata: Metadata = {
  title: "Add expense",
};

export default function NewExpensePage() {
  if (!config.authEnabled) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Expenses" title="Add expense" />
        <Card>Adding expenses doesn&apos;t work in the demo.</Card>
      </div>
    );
  }
  return (
    // The screen reads ?group from the URL, so it renders in the browser.
    <Suspense>
      <NewExpenseScreen />
    </Suspense>
  );
}
