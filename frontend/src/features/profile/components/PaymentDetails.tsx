"use client";

import { Card } from "@/components/ui/Card";
import { useAppSession } from "@/features/session/AppSession";
import { config } from "@/lib/config";

export function PaymentDetails() {
  const { me } = useAppSession();
  return (
    <Card title="Payment details">
      <p className="mb-3 text-xs text-muted">Group members who owe you money use these.</p>
      <dl className="space-y-3 text-sm">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] p-3">
          <dt className="text-muted">IBAN</dt>
          {/* PUT /me/bank-account isn't built yet, so only the demo has an (invented) IBAN. */}
          <dd className="font-mono">{config.authEnabled ? "Coming soon" : "DE89 •••• •••• 3000"}</dd>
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
