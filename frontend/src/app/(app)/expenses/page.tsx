import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/PageHeader";
import { ComingSoonButton } from "@/components/ui/ComingSoonButton";
import { ExpenseBrowser } from "@/features/expenses/components/ExpenseBrowser";
import { ExpensesScreen } from "@/features/expenses/components/ExpensesScreen";
import { config } from "@/lib/config";
import { expenses } from "@/lib/demo/data";

export const metadata: Metadata = {
  title: "Expenses",
};

export default function ExpensesPage() {
  if (config.authEnabled) return <ExpensesScreen />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow="Expenses"
        title="All expenses"
        subtitle={`${expenses.length} expenses across your groups`}
        action={<ComingSoonButton label="+ Add expense" message="Adding expenses is coming soon." />}
      />
      <ExpenseBrowser />
    </div>
  );
}
