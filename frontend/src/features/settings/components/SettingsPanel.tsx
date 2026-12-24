"use client";

import { useState, type ReactNode } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Toggle } from "@/components/ui/Toggle";
import { cn } from "@/lib/cn";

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

// Settings with local state only (demo): nothing is saved yet.
export function SettingsPanel() {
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
  const [confirmDelete, setConfirmDelete] = useState(false);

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

      <section className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 sm:p-6">
        <h2 className="font-display text-xs font-semibold tracking-[0.2em] text-rose-200 uppercase">
          Danger zone
        </h2>
        <p className="mt-2 text-sm text-muted">
          Deleting your account removes your profile and payment details. Groups keep the
          expenses you were part of.
        </p>
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className={cn(
            "mt-4 rounded-xl border border-rose-300/50 px-4 py-2 text-sm font-semibold text-rose-100 transition-colors hover:bg-rose-500/20",
          )}
        >
          Delete account
        </button>
        {confirmDelete ? (
          <div className="mt-3">
            <Alert tone="error">Demo only: account deletion is not connected yet.</Alert>
          </div>
        ) : null}
      </section>
    </div>
  );
}
