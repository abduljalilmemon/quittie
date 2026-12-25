"use client";

import { useCallback, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { LoadState } from "@/components/ui/LoadState";
import type { Settlement } from "@/features/dashboard/types";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/money";
import { useLoad } from "@/lib/useLoad";

import { getPaymentDetails, recordPayment } from "../api";
import { METHODS, methodName } from "../lib/methods";
import type { Method, Payment, PaymentDetails } from "../types";
import { BankTransferDetails, PaypalDetails } from "./PayDetails";

type Props = {
  settlement: Settlement;
  myId: string;
  onRecorded: (payment: Payment) => void;
};

// Pay somebody you owe: how to pay them, then "I've paid". Quittie never moves money.
export function PayPanel(props: Props) {
  const { groupId, personId } = props.settlement;
  const load = useCallback(() => getPaymentDetails(groupId, personId), [groupId, personId]);
  const { data: details, error, retry } = useLoad(load);
  if (!details) return <LoadState error={error} retry={retry} />;
  return <Record {...props} details={details} amountCents={details.amountCents} />;
}

// Somebody paid you: record it.
export function ReceivedPanel(props: Props) {
  return <Record {...props} amountCents={props.settlement.amountCents} />;
}

function Record({
  settlement: s,
  myId,
  onRecorded,
  amountCents,
  details,
}: Props & { amountCents: number; details?: PaymentDetails }) {
  const [method, setMethod] = useState<Method>(
    !details || details.bankTransfer ? "girocode" : details.paypalMeUrl ? "paypal" : "cash",
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const record = async () => {
    setPending(true);
    setError(null);
    try {
      onRecorded(
        await recordPayment(s.groupId, {
          fromUserId: details ? myId : s.personId,
          toUserId: details ? s.personId : myId,
          amountCents,
          method,
        }),
      );
    } catch (err) {
      setError((err as Error).message);
      setPending(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-cyan-300/30 bg-ocean-950/50 p-4">
      <fieldset>
        <legend className="mb-2 text-xs text-muted">
          {details ? "How do you pay?" : "How did they pay you?"}
        </legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {METHODS.map((m) => (
            <label
              key={m}
              className={cn(
                "cursor-pointer rounded-xl border px-2 py-2 text-center text-xs font-semibold has-focus-visible:outline-2 has-focus-visible:outline-neon",
                method === m
                  ? "border-neon bg-cyan-300/20"
                  : "border-line bg-white/5 text-muted",
              )}
            >
              <input
                type="radio"
                name={`method-${s.id}`}
                className="sr-only"
                checked={method === m}
                onChange={() => setMethod(m)}
              />
              {methodName[m]}
            </label>
          ))}
        </div>
      </fieldset>
      {details && method === "girocode" ? <BankTransferDetails details={details} /> : null}
      {details && method === "paypal" ? <PaypalDetails details={details} /> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="button" className="w-full" disabled={pending} onClick={record}>
        {pending
          ? "Saving…"
          : details
            ? `I've paid ${formatCents(amountCents)}`
            : `I got ${formatCents(amountCents)}`}
      </Button>
    </div>
  );
}
