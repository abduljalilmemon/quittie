"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Toggle } from "@/components/ui/Toggle";

import { DeleteAccount } from "./DeleteAccount";

function Row({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-white/[0.03] p-3 sm:p-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      </div>
      {children}
    </div>
  );
}

const selectClass =
  "rounded-xl border border-line bg-ocean-950/60 px-3 py-2 text-sm text-ink outline-none focus:border-neon focus:ring-2 focus:ring-neon/25";

// The API has no settings yet, so with a real login there is only this.
export function LiveSettings() {
  return (
    <div className="space-y-6">
      <Card title="Money">
        <Row title="Currency" hint="Only euros for now">
          <span className="rounded-xl border border-line bg-ocean-950/60 px-3 py-2 text-sm">€ EUR</span>
        </Row>
      </Card>
      <DeleteAccount />
    </div>
  );
}

// The demo: local state only, nothing is saved.
export function DemoSettings() {
  const [s, setS] = useState({
    emailNotifications: true,
    pushNotifications: false,
    weeklySummary: true,
    showPaymentDetails: true,
    reducedMotion: false,
    defaultSplit: "equal",
    language: "en",
  });
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof typeof s>(key: K, value: (typeof s)[K]) => {
    setS((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  return (
    <div className="space-y-6">
      <Card title="Notifications">
        <div className="space-y-2">
          <Row title="Email notifications" hint="New expenses and payments in your groups">
            <Toggle
              label="Email notifications"
              checked={s.emailNotifications}
              onChange={(v) => set("emailNotifications", v)}
            />
          </Row>
          <Row title="Push notifications" hint="On this device">
            <Toggle
              label="Push notifications"
              checked={s.pushNotifications}
              onChange={(v) => set("pushNotifications", v)}
            />
          </Row>
          <Row title="Weekly summary" hint="Every Monday: who owes whom">
            <Toggle
              label="Weekly summary"
              checked={s.weeklySummary}
              onChange={(v) => set("weeklySummary", v)}
            />
          </Row>
        </div>
      </Card>

      <Card title="Money">
        <div className="space-y-2">
          <Row title="Currency" hint="Only euros for now">
            <span className="rounded-xl border border-line bg-ocean-950/60 px-3 py-2 text-sm">€ EUR</span>
          </Row>
          <Row title="Default split" hint="Used when you add an expense">
            <select
              aria-label="Default split"
              value={s.defaultSplit}
              onChange={(e) => set("defaultSplit", e.target.value)}
              className={selectClass}
            >
              <option value="equal">Equally</option>
              <option value="exact">Exact amounts</option>
            </select>
          </Row>
        </div>
      </Card>

      <Card title="Privacy and display">
        <div className="space-y-2">
          <Row title="Show my payment details" hint="Group members can see your IBAN and PayPal.me">
            <Toggle
              label="Show my payment details"
              checked={s.showPaymentDetails}
              onChange={(v) => set("showPaymentDetails", v)}
            />
          </Row>
          <Row title="Reduce motion" hint="Fewer animations">
            <Toggle
              label="Reduce motion"
              checked={s.reducedMotion}
              onChange={(v) => set("reducedMotion", v)}
            />
          </Row>
          <Row title="Language">
            <select
              aria-label="Language"
              value={s.language}
              onChange={(e) => set("language", e.target.value)}
              className={selectClass}
            >
              <option value="en">English</option>
              <option value="de">Deutsch</option>
            </select>
          </Row>
        </div>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="button" onClick={() => setSaved(true)}>
          Save settings
        </Button>
        {saved ? (
          <span className="text-sm text-emerald-300">Saved on this page only (demo).</span>
        ) : null}
      </div>

      <DeleteAccount />
    </div>
  );
}
