"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { config } from "@/lib/config";
import { formatCents } from "@/lib/money";

import type { Settlement } from "../types";

export function SettleUp({ settlements }: { settlements: Settlement[] }) {
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <Card
      title="Settle up"
      action={
        <Link href="/settle-up" className="text-xs font-semibold text-accent hover:underline">
          Open
        </Link>
      }
    >
      {settlements.length === 0 ? (
        <p className="text-sm text-muted">You are settled up. 🎉</p>
      ) : null}
      <ul className="space-y-2">
        {settlements.map((s) => {
          const youOwe = s.direction === "you-owe";
          return (
            <li
              key={s.id}
              className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3"
            >
              <span
                aria-hidden
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-cyan-300/40 bg-gradient-to-br from-cyan-400/30 to-blue-600/30 text-sm font-bold"
              >
                {s.person[0]}
              </span>
              <span className="min-w-0 flex-1 text-sm">
                {youOwe ? (
                  <>
                    You owe <strong>{s.person}</strong>
                  </>
                ) : (
                  <>
                    <strong>{s.person}</strong> owes you
                  </>
                )}
                <span
                  className={
                    youOwe ? "block font-semibold text-rose-300" : "block font-semibold text-emerald-300"
                  }
                >
                  {formatCents(s.amountCents)}
                </span>
                <span className="block truncate text-xs text-muted">{s.groupName}</span>
              </span>
              {config.authEnabled ? (
                <ButtonLink
                  href="/settle-up"
                  variant={youOwe ? "primary" : "secondary"}
                  className="shrink-0 px-3 py-2 text-xs"
                >
                  {youOwe ? "Pay" : "Got it"}
                </ButtonLink>
              ) : (
                <Button
                  type="button"
                  variant={youOwe ? "primary" : "secondary"}
                  className="shrink-0 px-3 py-2 text-xs"
                  onClick={() =>
                    setNotice(
                      youOwe
                        ? "Paying with GiroCode or PayPal.me is coming soon."
                        : "Reminders are coming soon.",
                    )
                  }
                >
                  {youOwe ? "Pay" : "Remind"}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {notice ? (
        <div className="mt-3">
          <Alert>{notice}</Alert>
        </div>
      ) : null}
    </Card>
  );
}
