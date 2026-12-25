"use client";

import { useCallback, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadState } from "@/components/ui/LoadState";
import { ShowMore } from "@/components/ui/ShowMore";
import type { Person } from "@/features/expenses/types";
import { useAppSession } from "@/features/session/AppSession";
import { formatCents } from "@/lib/money";
import { usePages } from "@/lib/usePages";

import { deletePayment, getPayments } from "../api";
import { methodName } from "../lib/methods";
import type { Payment } from "../types";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

// The payments recorded in a group. Either side can delete one that is wrong.
export function PaymentList({ groupId, onChanged }: { groupId: string; onChanged: () => void }) {
  const { me } = useAppSession();
  const load = useCallback((cursor?: string) => getPayments(groupId, cursor), [groupId]);
  const { data, error, retry, ...more } = usePages(load);

  return (
    <Card title="Payments">
      {!data ? (
        <LoadState error={error} retry={retry} />
      ) : data.items.length === 0 ? (
        <p className="text-sm text-muted">No payments yet.</p>
      ) : (
        <ul className="divide-y divide-white/5">
          {data.items.map((p) => (
            <PaymentItem
              key={p.id}
              groupId={groupId}
              payment={p}
              myId={me?.id}
              onDeleted={() => {
                retry();
                onChanged();
              }}
            />
          ))}
        </ul>
      )}
      <ShowMore data={data} {...more} />
    </Card>
  );
}

function PaymentItem({
  groupId,
  payment: p,
  myId,
  onDeleted,
}: {
  groupId: string;
  payment: Payment;
  myId?: string;
  onDeleted: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameOf = (person: Person, you: string) => (person.id === myId ? you : person.name);
  const mine = p.from.id === myId || p.to.id === myId;

  const remove = async () => {
    setPending(true);
    setError(null);
    try {
      await deletePayment(groupId, p.id);
      onDeleted();
    } catch (err) {
      setError((err as Error).message);
      setPending(false);
    }
  };

  return (
    <li className="space-y-3 py-3 text-sm first:pt-0 last:pb-0">
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1 break-words">
          <strong>{nameOf(p.from, "You")}</strong> paid <strong>{nameOf(p.to, "you")}</strong>
          <span className="block text-xs text-muted">
            {dateFormat.format(new Date(p.createdAt))} · {methodName[p.method]} · added by{" "}
            {nameOf(p.createdBy, "you")}
          </span>
        </span>
        <span className="text-right">
          <span className="block font-semibold">{formatCents(p.amountCents)}</span>
          {mine && !asking ? (
            <button
              type="button"
              onClick={() => setAsking(true)}
              className="py-1 text-xs font-semibold text-accent hover:underline"
            >
              Delete
            </button>
          ) : null}
        </span>
      </div>
      {asking ? (
        <div className="flex flex-wrap items-center gap-3">
          <span>Delete this payment? The debt comes back.</span>
          <Button type="button" disabled={pending} onClick={remove}>
            {pending ? "Deleting…" : "Yes, delete"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => setAsking(false)}
          >
            Keep it
          </Button>
        </div>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
    </li>
  );
}
