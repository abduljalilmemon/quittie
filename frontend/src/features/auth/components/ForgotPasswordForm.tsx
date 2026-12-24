"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { config } from "@/lib/config";
import { useForm } from "@/lib/useForm";

import { sendResetLink } from "../api";
import { validateForgotPassword } from "../lib/validation";
import type { ForgotPasswordValues } from "../types";

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { formError, pending, field, onSubmit } = useForm<ForgotPasswordValues>(
    { email: "" },
    validateForgotPassword,
    async ({ email }) => {
      setSentTo(null);
      if (config.authEnabled) await sendResetLink(email);
      setSentTo(email.trim());
    },
  );

  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
      <FormField
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        {...field("email")}
      />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Sending…" : "Send reset link"}
      </Button>
      {formError ? <Alert tone="error">{formError.message}</Alert> : null}
      {sentTo ? (
        <Alert>
          If an account exists for <strong>{sentTo}</strong>, we sent a reset link.
          {config.authEnabled ? null : " (Demo: no email is sent.)"}
        </Alert>
      ) : null}
      <p className="pt-2 text-center text-sm text-muted">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-accent hover:underline">
          Back to log in
        </Link>
      </p>
    </form>
  );
}
