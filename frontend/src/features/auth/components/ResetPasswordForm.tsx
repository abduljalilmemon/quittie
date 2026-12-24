"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { config } from "@/lib/config";
import { useForm } from "@/lib/useForm";

import { finishEmailLink, setNewPassword } from "../api";
import { MIN_PASSWORD_LENGTH, validateNewPassword } from "../lib/validation";
import type { ResetPasswordValues } from "../types";

type LinkState = "checking" | "ok" | "invalid";

// The reset link from the email opens this page with a session in the URL hash.
export function ResetPasswordForm() {
  const [link, setLink] = useState<LinkState>(config.authEnabled ? "checking" : "ok");
  const [done, setDone] = useState(false);
  const { formError, pending, field, onSubmit } = useForm<ResetPasswordValues>(
    { password: "", confirmPassword: "" },
    validateNewPassword,
    async ({ password }) => {
      if (config.authEnabled) await setNewPassword(password);
      setDone(true);
    },
  );

  useEffect(() => {
    if (!config.authEnabled) return;
    let current = true;
    finishEmailLink().then(
      (loggedIn) => {
        if (current) setLink(loggedIn ? "ok" : "invalid");
      },
      () => {
        if (current) setLink("invalid");
      },
    );
    return () => {
      current = false;
      setDone(false); // Next.js keeps this page's state for a later visit
    };
  }, []);

  if (link === "checking") {
    return <div className="mt-6 h-48 animate-pulse rounded-xl bg-white/5" />;
  }

  if (done) {
    return (
      <div className="mt-6 space-y-4">
        <Alert>
          {config.authEnabled ? "Your new password is saved." : "Demo: no password was changed."}
        </Alert>
        <ButtonLink href="/dashboard" className="w-full">
          Go to your dashboard
        </ButtonLink>
      </div>
    );
  }

  if (link === "invalid") {
    return (
      <div className="mt-6 space-y-4">
        <Alert tone="error">
          This reset link is missing, expired or already used. Ask for a new one.
        </Alert>
        <ButtonLink href="/forgot-password" className="w-full">
          Get a new link
        </ButtonLink>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
      <FormField
        label="New password"
        type="password"
        autoComplete="new-password"
        placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
        {...field("password")}
      />
      <FormField
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        placeholder="Type it again"
        {...field("confirmPassword")}
      />
      {formError ? <Alert tone="error">{formError.message}</Alert> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Saving…" : "Set new password"}
      </Button>
      <p className="pt-2 text-center text-sm text-muted">
        <Link href="/login" className="font-semibold text-accent hover:underline">
          Back to log in
        </Link>
      </p>
    </form>
  );
}
