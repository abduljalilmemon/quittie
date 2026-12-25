"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { formatCents } from "@/lib/money";

import type { PaymentDetails } from "../types";

const askThem = (name: string, what: string) => (
  <p className="text-sm text-muted">
    {name} hasn&apos;t added {what}. Ask them, or pay another way.
  </p>
);

const inFours = (iban: string) => iban.replace(/(.{4})(?=.)/g, "$1 ");

export function BankTransferDetails({ details }: { details: PaymentDetails }) {
  const [copied, setCopied] = useState(false);
  const bank = details.bankTransfer;
  if (!bank) return askThem(details.to.name, "a bank account");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(bank.iban);
      setCopied(true);
    } catch {
      setCopied(false); // The IBAN is on the page to copy by hand.
    }
  };

  const rows = [
    ["To", bank.accountHolder],
    ["IBAN", inFours(bank.iban)],
    ...(bank.bic ? [["BIC", bank.bic]] : []),
    ["Amount", formatCents(details.amountCents)],
    ["Reference", details.reference],
  ];
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      {/* A data URL made by our API, so next/image has nothing to optimise. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={bank.girocodeSvg}
        alt={`GiroCode to pay ${details.to.name} ${formatCents(details.amountCents)}`}
        className="h-44 w-44 shrink-0 rounded-xl bg-white p-2"
      />
      <div className="w-full min-w-0 space-y-3 text-sm">
        <p className="text-muted">Scan it with your banking app, or make a normal transfer:</p>
        <dl className="space-y-1">
          {rows.map(([label, value]) => (
            <div key={label} className="flex gap-3">
              <dt className="w-20 shrink-0 text-muted">{label}</dt>
              <dd className="min-w-0 font-medium break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <Button type="button" variant="secondary" onClick={copy}>
          {copied ? "Copied" : "Copy IBAN"}
        </Button>
      </div>
    </div>
  );
}

export function PaypalDetails({ details }: { details: PaymentDetails }) {
  // Only ever link to PayPal itself.
  if (!details.paypalMeUrl?.startsWith("https://paypal.me/")) {
    return askThem(details.to.name, "a PayPal.me name");
  }
  return (
    <div className="space-y-2 text-sm">
      <p className="text-muted">Opens PayPal with {formatCents(details.amountCents)} filled in:</p>
      <a
        href={details.paypalMeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold break-all text-accent hover:underline"
      >
        {details.paypalMeUrl.replace("https://", "")}
      </a>
    </div>
  );
}
