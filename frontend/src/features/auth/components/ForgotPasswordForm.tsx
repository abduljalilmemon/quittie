"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";

import { useAuthForm } from "../lib/useAuthForm";
import { validateForgotPassword } from "../lib/validation";
import type { ForgotPasswordValues } from "../types";

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { pending, field, onSubmit } = useAuthForm<ForgotPasswordValues>(
    { email: "" },
    validateForgotPassword,
    async ({ email }) => {
      // TODO: call the "send reset link" API once the backend has one.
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
      {sentTo ? (
        <Alert>
          If an account exists for <strong>{sentTo}</strong>, we will send a reset link. (Not
          connected to the backend yet.)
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
