"use client";

import Link from "next/link";

import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { LoadState } from "@/components/ui/LoadState";
import { getDashboard } from "@/features/dashboard/api";
import type { Settlement } from "@/features/dashboard/types";
import { cn } from "@/lib/cn";
import { formatCents, formatSignedCents } from "@/lib/money";
import { useLoad } from "@/lib/useLoad";

// /settle-up: the payments you are part of, from GET /dashboard.
export function LiveSettleUp() {
  const { data, error, retry } = useLoad(getDashboard);
  const youPay = data?.settlements.filter((s) => s.direction === "you-owe") ?? [];
  const youGet = data?.settlements.filter((s) => s.direction === "owes-you") ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        eyebrow="Settle up"
        title="Get quitt"
        subtitle={
          data
            ? `Fewest payments to settle every group · your net: ${formatSignedCents(data.totals.net)}`
            : "Fewest payments to settle every group"
        }
      />
      {data ? (
        <>
          <Alert>Paying with a bank QR code or PayPal.me, and recording payments, is coming soon.</Alert>
          <div className="grid gap-6 lg:grid-cols-2">
            <Payments title="You pay" empty="You don't owe anyone. 🎉" list={youPay} />
            <Payments title="You get" empty="Nobody owes you right now." list={youGet} />
          </div>
        </>
      ) : (
        <LoadState error={error} retry={retry} />
      )}
    </div>
  );
}

function Payments({ title, empty, list }: { title: string; empty: string; list: Settlement[] }) {
  return (
    <Card title={title} action={<span className="text-xs text-muted">{list.length}</span>}>
      {list.length === 0 ? <p className="text-sm text-muted">{empty}</p> : null}
      <ul className="space-y-2">
        {list.map((s) => (
          <li key={s.id} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
            <Avatar name={s.person} />
            <span className="min-w-0 flex-1 text-sm break-words">
              {s.direction === "you-owe" ? (
                <>
                  Pay <strong>{s.person}</strong>
                </>
              ) : (
                <>
                  <strong>{s.person}</strong> pays you
                </>
              )}
              <Link
                href={`/groups/${s.groupId}`}
                className="block text-xs text-accent hover:underline"
              >
                {s.groupName}
              </Link>
            </span>
            <span
              className={cn(
                "font-semibold",
                s.direction === "you-owe" ? "text-rose-300" : "text-emerald-300",
              )}
            >
              {formatCents(s.amountCents)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
