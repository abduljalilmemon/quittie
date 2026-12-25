import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/PageHeader";
import { LiveSettleUp } from "@/features/settle-up/components/LiveSettleUp";
import { SettleUpBoard } from "@/features/settle-up/components/SettleUpBoard";
import { config } from "@/lib/config";
import { allTransfers, myTotals } from "@/lib/demo/balances";
import { ME } from "@/lib/demo/data";
import { formatSignedCents } from "@/lib/money";

export const metadata: Metadata = {
  title: "Settle up",
};

export default function SettleUpPage() {
  if (config.authEnabled) return <LiveSettleUp />;

  const transfers = allTransfers();
  const mine = transfers.filter((t) => t.from === ME || t.to === ME);
  const others = transfers.filter((t) => t.from !== ME && t.to !== ME);
  const { net } = myTotals();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        eyebrow="Settle up"
        title="Get quitt"
        subtitle={`Fewest payments to settle every group · your net: ${formatSignedCents(net)}`}
      />
      <SettleUpBoard mine={mine} others={others} />
    </div>
  );
}
