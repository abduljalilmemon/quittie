"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { LoadState } from "@/components/ui/LoadState";
import { getDashboard } from "@/features/dashboard/api";
import type { Settlement } from "@/features/dashboard/types";
import { useAppSession } from "@/features/session/AppSession";
import { cn } from "@/lib/cn";
import { formatCents, formatSignedCents } from "@/lib/money";
import { useLoad } from "@/lib/useLoad";

import type { Payment } from "../types";
import { PayPanel, ReceivedPanel } from "./SettlePanel";

type Done = { payment: Payment; groupId: string; groupName: string };

// /settle-up: the payments you are part of, from GET /dashboard. Open one to pay and record it.
export function LiveSettleUp() {
  const { me } = useAppSession();
  const { data, error, retry } = useLoad(getDashboard);
  const [openId, setOpenId] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  // Next.js keeps this page's state when you leave it. Close the panel then: it can show an IBAN.
  useEffect(
    () => () => {
      setOpenId(null);
      setDone(null);
    },
    [],
  );

  const list = (direction: Settlement["direction"]) =>
    data?.settlements.filter((s) => s.direction === direction) ?? [];
  const shared = {
    myId: me?.id,
    openId,
    onOpen: (id: string | null) => {
      setOpenId(id);
      setDone(null);
    },
    onRecorded: (s: Settlement, payment: Payment) => {
      setOpenId(null);
      setDone({ payment, groupId: s.groupId, groupName: s.groupName });
      retry();
    },
  };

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
      {done ? (
        <Alert>
          Saved:{" "}
          {done.payment.from.id === me?.id
            ? `you paid ${done.payment.to.name}`
            : `${done.payment.from.name} paid you`}{" "}
          {formatCents(done.payment.amountCents)}. A mistake? Delete it in{" "}
          <Link href={`/groups/${done.groupId}`} className="font-semibold underline">
            {done.groupName}
          </Link>
          .
        </Alert>
      ) : null}
      {data ? (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Payments title="You pay" empty="You don't owe anyone. 🎉" list={list("you-owe")} {...shared} />
          <Payments title="You get" empty="Nobody owes you right now." list={list("owes-you")} {...shared} />
        </div>
      ) : (
        <LoadState error={error} retry={retry} />
      )}
    </div>
  );
}

function Payments({
  title,
  empty,
  list,
  myId,
  openId,
  onOpen,
  onRecorded,
}: {
  title: string;
  empty: string;
  list: Settlement[];
  myId?: string;
  openId: string | null;
  onOpen: (id: string | null) => void;
  onRecorded: (s: Settlement, payment: Payment) => void;
}) {
  return (
    <Card title={title} action={<span className="text-xs text-muted">{list.length}</span>}>
      {list.length === 0 ? <p className="text-sm text-muted">{empty}</p> : null}
      <ul className="space-y-2">
        {list.map((s) => {
          const youOwe = s.direction === "you-owe";
          const open = openId === s.id;
          const Panel = youOwe ? PayPanel : ReceivedPanel;
          return (
            <li key={s.id} className="space-y-3 rounded-xl bg-white/[0.03] p-3">
              <div className="flex items-center gap-3">
                <Avatar name={s.person} />
                <span className="min-w-0 flex-1 text-sm break-words">
                  {youOwe ? (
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
                <span className="text-right">
                  <span
                    className={cn(
                      "block font-semibold",
                      youOwe ? "text-rose-300" : "text-emerald-300",
                    )}
                  >
                    {formatCents(s.amountCents)}
                  </span>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => onOpen(open ? null : s.id)}
                    className="py-1 text-xs font-semibold text-accent hover:underline"
                  >
                    {open ? "Close" : youOwe ? "Pay" : "Got it"}
                  </button>
                </span>
              </div>
              {open && myId ? (
                <Panel settlement={s} myId={myId} onRecorded={(p) => onRecorded(s, p)} />
              ) : null}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
