"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { formatCents } from "@/lib/money";

import { scanReceipt } from "../api";
import { hasScanConsent, saveScanConsent } from "../lib/scanConsent";
import type { ReceiptSuggestion } from "../types";

const MAX_BYTES = 10 * 1024 * 1024;

type Props = {
  userId: string;
  suggestion: ReceiptSuggestion | null;
  onSuggestion: (suggestion: ReceiptSuggestion) => void;
};

// "Scan a receipt" above the expense form. The result only fills in the form.
export function ReceiptScan({ userId, suggestion, onSuggestion }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // An answer that comes after the user has left the page must not fill in the next form.
  const visit = useRef(0);
  useEffect(
    () => () => {
      visit.current++;
      setAsking(false);
      setPending(false);
      setError(null);
    },
    [],
  );

  const choose = () => {
    if (hasScanConsent(userId)) input.current?.click();
    else setAsking(true);
  };

  const scan = async (e: ChangeEvent<HTMLInputElement>) => {
    const photo = e.target.files?.[0];
    e.target.value = ""; // So the same photo can be picked again.
    if (!photo) return;
    if (photo.size > MAX_BYTES) {
      setError("Use a photo of at most 10 MB.");
      return;
    }
    const thisVisit = visit.current;
    setPending(true);
    setError(null);
    try {
      const result = await scanReceipt(photo);
      if (visit.current === thisVisit) onSuggestion(result);
    } catch (err) {
      if (visit.current === thisVisit) setError((err as Error).message);
    } finally {
      if (visit.current === thisVisit) setPending(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* No `capture`: phones then offer the camera and the photo library. */}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Receipt photo"
        className="hidden"
        onChange={scan}
      />
      {asking ? (
        <div className="space-y-3 rounded-xl border border-line bg-ocean-950/40 p-4">
          <p className="text-sm">
            The photo is sent to Anthropic, an AI provider, to read the receipt. It isn&apos;t stored
            by Quittie. Don&apos;t scan receipts that show more than the purchase (e.g. your name or
            card number).
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={() => {
                saveScanConsent(userId);
                setAsking(false);
                input.current?.click();
              }}
            >
              OK, choose a photo
            </Button>
            <Button type="button" variant="secondary" onClick={() => setAsking(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          disabled={pending}
          onClick={choose}
        >
          {pending ? "Reading the receipt…" : "Scan a receipt"}
        </Button>
      )}
      {error ? <Alert tone="error">{error}</Alert> : null}
      {suggestion && !pending ? <Suggestion suggestion={suggestion} /> : null}
    </div>
  );
}

// What was read, and what the user has to look at before saving.
function Suggestion({ suggestion: s }: { suggestion: ReceiptSuggestion }) {
  const missing = [
    s.shop === null && "the shop",
    s.totalCents === null && "the total",
    s.date === null && "the date",
  ].filter(Boolean);

  return (
    <div className="space-y-3">
      <Alert>
        We filled in the form from your receipt. Check it before you save.
        {missing.length > 0 ? ` We couldn't read ${missing.join(" and ")}.` : ""}
        {s.currency === null ? " The receipt shows no currency: make sure it's in euros." : ""}
        {s.itemsMatchTotal === false ? " The items don't add up to the total." : ""}
      </Alert>
      {s.items.length > 0 ? (
        <details className="rounded-xl bg-white/[0.03] p-3 text-sm">
          <summary className="cursor-pointer font-medium">
            {s.items.length === 1 ? "1 item" : `${s.items.length} items`} on the receipt
          </summary>
          <ul className="mt-2 space-y-1">
            {s.items.map((item, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="min-w-0 break-words">{item.title ?? "Not readable"}</span>
                <span className="tabular-nums">
                  {item.amountCents === null ? "?" : formatCents(item.amountCents)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
