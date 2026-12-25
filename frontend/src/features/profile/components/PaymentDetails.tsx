"use client";

import { useEffect, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAppSession } from "@/features/session/AppSession";
import { config } from "@/lib/config";

import { BankAccountForm } from "./BankAccountForm";

const linkClass = "text-xs font-semibold text-accent hover:underline disabled:opacity-60";

// "DE89 •••• 3000": enough to recognise it, also with somebody looking over your shoulder.
const shortIban = (iban: string) => `${iban.slice(0, 4)} •••• ${iban.slice(-4)}`;

export function PaymentDetails() {
  const { me, removeBankAccount } = useAppSession();
  const [mode, setMode] = useState<"view" | "edit" | "remove">("view");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Next.js keeps this page's state when you leave it: don't come back to an open form.
  useEffect(() => () => setMode("view"), []);

  const remove = async () => {
    setPending(true);
    setError(null);
    try {
      await removeBankAccount();
      setMode("view");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPending(false);
    }
  };

  if (me && mode === "edit") {
    return (
      <Card title="Bank account">
        <BankAccountForm me={me} onDone={() => setMode("view")} />
      </Card>
    );
  }

  const account = me?.bankAccount;
  return (
    <Card title="Payment details">
      <p className="mb-3 text-xs text-muted">Group members who owe you money use these.</p>
      <dl className="space-y-3 text-sm">
        <div className="rounded-xl bg-white/[0.03] p-3">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">IBAN</dt>
            <dd className="font-mono">
              {!config.authEnabled
                ? "DE89 •••• 3000"
                : account
                  ? shortIban(account.iban)
                  : me
                    ? "Not added"
                    : "…"}
            </dd>
          </div>
          {account ? (
            <p className="mt-1 text-right text-xs break-words text-muted">{account.accountHolder}</p>
          ) : null}
          {me && config.authEnabled ? (
            <div className="mt-2 flex justify-end gap-4">
              <button type="button" className={linkClass} onClick={() => setMode("edit")}>
                {account ? "Change bank account" : "Add bank account"}
              </button>
              {account && mode === "view" ? (
                <button type="button" className={linkClass} onClick={() => setMode("remove")}>
                  Remove
                </button>
              ) : null}
            </div>
          ) : null}
          {account && mode === "remove" ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="text-sm">Remove your bank account?</span>
              <Button type="button" disabled={pending} onClick={remove}>
                {pending ? "Removing…" : "Yes, remove"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={pending}
                onClick={() => setMode("view")}
              >
                Keep it
              </Button>
            </div>
          ) : null}
          {error ? (
            <div className="mt-3">
              <Alert tone="error">{error}</Alert>
            </div>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] p-3">
          <dt className="text-muted">PayPal.me</dt>
          <dd className="min-w-0 font-mono break-all">
            {me?.paypalMe ? `paypal.me/${me.paypalMe}` : me ? "Not added" : "…"}
          </dd>
        </div>
      </dl>
    </Card>
  );
}
