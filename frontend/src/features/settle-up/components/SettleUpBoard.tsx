"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import type { Transfer } from "@/lib/demo/balances";
import { ME, displayName, groupById, personById } from "@/lib/demo/data";
import { formatCents } from "@/lib/money";

type Method = "girocode" | "paypal";

const keyOf = (t: Transfer) => `${t.groupId}-${t.from}-${t.to}`;

// Payment panel for one transfer you have to make. Demo only: no money moves.
function PayPanel({ t, onDone }: { t: Transfer; onDone: () => void }) {
  const [method, setMethod] = useState<Method>("girocode");
  const to = personById(t.to);
  const euros = (t.amountCents / 100).toFixed(2);

  return (
    <div className="mt-3 space-y-4 rounded-2xl border border-cyan-300/30 bg-ocean-950/50 p-4">
      <div className="flex gap-2" role="tablist" aria-label="Payment method">
        {(
          [
            ["girocode", "Bank QR (GiroCode)"],
            ["paypal", "PayPal.me"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={method === m}
            onClick={() => setMethod(m)}
            disabled={m === "paypal" && !to.paypalMe}
            className={cn(
              "flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition-all disabled:opacity-40",
              method === m
                ? "border-cyan-300/60 bg-cyan-300/15 shadow-[0_0_14px_rgb(34_211_238/0.3)]"
                : "border-line bg-white/5 text-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {method === "girocode" ? (
        <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
          <div
            aria-label="QR code placeholder"
            className="flex h-32 w-32 shrink-0 items-center justify-center rounded-xl border border-dashed border-cyan-300/50 bg-white/5 p-3 text-[11px] text-muted"
          >
            QR code appears here
          </div>
          <div className="text-sm">
            <p className="text-muted">Scan with your banking app to pay</p>
            <p className="mt-1 font-display text-xl font-bold">{formatCents(t.amountCents)}</p>
            <p className="mt-1 text-xs text-muted">
              to {to.name} · IBAN DE89 •••• •••• 3000 (demo)
            </p>
          </div>
        </div>
      ) : (
        <div className="text-sm">
          <p className="text-muted">Opens PayPal with the amount filled in:</p>
          <p className="mt-1 rounded-lg bg-white/5 px-3 py-2 font-mono text-xs break-all">
            paypal.me/{to.paypalMe}/{euros}EUR
          </p>
          <p className="mt-1 text-xs text-muted">Demo: the link is not opened.</p>
        </div>
      )}

      <Button type="button" onClick={onDone} className="w-full">
        I&apos;ve paid, mark as settled
      </Button>
    </div>
  );
}

export function SettleUpBoard({ mine, others }: { mine: Transfer[]; others: Transfer[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [settled, setSettled] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);

  const markSettled = (t: Transfer) => {
    setSettled((s) => new Set(s).add(keyOf(t)));
    setOpen(null);
    setNotice(`Marked ${formatCents(t.amountCents)} as settled (demo, not saved).`);
  };

  const youPay = mine.filter((t) => t.from === ME);
  const youGet = mine.filter((t) => t.to === ME);

  return (
    <div className="space-y-6">
      {notice ? <Alert>{notice}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="You pay" action={<span className="text-xs text-muted">{youPay.length}</span>}>
          {youPay.length === 0 ? (
            <p className="text-sm text-muted">You don&apos;t owe anyone. 🎉</p>
          ) : (
            <ul className="space-y-2">
              {youPay.map((t) => {
                const k = keyOf(t);
                const done = settled.has(k);
                return (
                  <li key={k} className="rounded-xl bg-white/[0.03] p-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={personById(t.to).name} />
                      <span className="min-w-0 flex-1 text-sm">
                        Pay <strong>{personById(t.to).name}</strong>
                        <span className="block text-xs text-muted">
                          {groupById(t.groupId)?.emoji} {groupById(t.groupId)?.name}
                        </span>
                      </span>
                      <span className="text-right">
                        <span
                          className={cn(
                            "block font-semibold",
                            done ? "text-muted line-through" : "text-rose-300",
                          )}
                        >
                          {formatCents(t.amountCents)}
                        </span>
                        {done ? (
                          <span className="text-xs text-emerald-300">Settled</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setOpen(open === k ? null : k)}
                            className="text-xs font-semibold text-accent hover:underline"
                          >
                            {open === k ? "Close" : "Pay now"}
                          </button>
                        )}
                      </span>
                    </div>
                    {open === k && !done ? <PayPanel t={t} onDone={() => markSettled(t)} /> : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="You get" action={<span className="text-xs text-muted">{youGet.length}</span>}>
          {youGet.length === 0 ? (
            <p className="text-sm text-muted">Nobody owes you right now.</p>
          ) : (
            <ul className="space-y-2">
              {youGet.map((t) => {
                const k = keyOf(t);
                const done = settled.has(k);
                return (
                  <li key={k} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
                    <Avatar name={personById(t.from).name} />
                    <span className="min-w-0 flex-1 text-sm">
                      <strong>{personById(t.from).name}</strong> pays you
                      <span className="block text-xs text-muted">
                        {groupById(t.groupId)?.emoji} {groupById(t.groupId)?.name}
                      </span>
                    </span>
                    <span className="text-right">
                      <span
                        className={cn(
                          "block font-semibold",
                          done ? "text-muted line-through" : "text-emerald-300",
                        )}
                      >
                        {formatCents(t.amountCents)}
                      </span>
                      {done ? (
                        <span className="text-xs text-emerald-300">Received</span>
                      ) : (
                        <span className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setNotice(`Reminder to ${personById(t.from).name}: coming soon.`)}
                            className="text-xs font-semibold text-accent hover:underline"
                          >
                            Remind
                          </button>
                          <button
                            type="button"
                            onClick={() => markSettled(t)}
                            className="text-xs font-semibold text-muted hover:text-ink"
                          >
                            Got it
                          </button>
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Others in your groups">
        <ul className="grid gap-2 sm:grid-cols-2">
          {others.map((t) => (
            <li
              key={keyOf(t)}
              className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] p-3 text-sm"
            >
              <span className="min-w-0 truncate">
                {displayName(t.from)} <span className="text-accent">→</span> {displayName(t.to)}
                <span className="block text-xs text-muted">{groupById(t.groupId)?.name}</span>
              </span>
              <span className="font-semibold">{formatCents(t.amountCents)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
