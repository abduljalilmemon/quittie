"use client";

import { useEffect, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";

const RESEND_COOLDOWN_SECONDS = 30;

// Shown after signup: "check your inbox", with a resend button that has a cooldown.
export function VerifyEmailPanel() {
  const [cooldown, setCooldown] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const resend = () => {
    // TODO: call the "resend verification email" API once the backend has one.
    setNotice("Resending is not connected to the backend yet.");
    setCooldown(RESEND_COOLDOWN_SECONDS);
  };

  return (
    <div className="mt-6 space-y-4">
      <ol className="space-y-2 rounded-xl border border-line bg-ocean-950/40 p-4 text-sm text-muted">
        <li>1. Open the email from Quittie.</li>
        <li>2. Click the link to verify your address.</li>
        <li>3. Come back and log in.</li>
      </ol>
      <ButtonLink href="/login" className="w-full">
        Go to log in
      </ButtonLink>
      <Button
        type="button"
        variant="secondary"
        onClick={resend}
        disabled={cooldown > 0}
        className="w-full"
      >
        {cooldown > 0 ? `Resend email in ${cooldown}s` : "Resend email"}
      </Button>
      {notice ? <Alert>{notice}</Alert> : null}
      <p className="text-center text-xs text-muted">
        Can&apos;t find it? Check your spam folder.
      </p>
    </div>
  );
}
