"use client";

import { useEffect, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { config } from "@/lib/config";

import { resendVerification } from "../api";
import { signupEmail } from "../lib/signupEmail";

const RESEND_COOLDOWN_SECONDS = 30;

// Shown after signup: "check your inbox", with a resend button that has a cooldown.
export function VerifyEmailPanel() {
  const [cooldown, setCooldown] = useState(0);
  const [notice, setNotice] = useState<{ text: string; tone: "info" | "error" } | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const resend = async () => {
    if (!config.authEnabled) {
      setNotice({ tone: "info", text: "Demo: no email is sent." });
      return;
    }
    const email = signupEmail();
    if (!email) {
      setNotice({ tone: "info", text: "Log in with your email: you can resend the link there." });
      return;
    }
    setPending(true);
    try {
      await resendVerification(email);
      setNotice({ tone: "info", text: "We sent the email again." });
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setNotice({ tone: "error", text: (err as Error).message });
    } finally {
      setPending(false);
    }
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
        disabled={pending || cooldown > 0}
        className="w-full"
      >
        {cooldown > 0 ? `Resend email in ${cooldown}s` : "Resend email"}
      </Button>
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      <p className="text-center text-xs text-muted">
        Can&apos;t find it? Check your spam folder.
      </p>
    </div>
  );
}
