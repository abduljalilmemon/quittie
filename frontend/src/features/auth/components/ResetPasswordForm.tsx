"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";

import { useAuthForm } from "../lib/useAuthForm";
import { MIN_PASSWORD_LENGTH, validateNewPassword } from "../lib/validation";
import type { ResetPasswordValues } from "../types";

// The reset link from the email opens /reset-password?token=...
export function ResetPasswordForm() {
  const token = useSearchParams().get("token");
  const [notice, setNotice] = useState<string | null>(null);
  const { pending, field, onSubmit } = useAuthForm<ResetPasswordValues>(
    { password: "", confirmPassword: "" },
    validateNewPassword,
    async () => {
      // TODO: send token + new password to the backend once it has an API.
      setNotice("Password reset is not connected to the backend yet.");
    },
  );

  if (!token) {
    return (
      <div className="mt-6 space-y-4">
        <Alert tone="error">
          This reset link is missing or invalid. Ask for a new one.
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
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Saving…" : "Set new password"}
      </Button>
      {notice ? <Alert>{notice}</Alert> : null}
      <p className="pt-2 text-center text-sm text-muted">
        <Link href="/login" className="font-semibold text-accent hover:underline">
          Back to log in
        </Link>
      </p>
    </form>
  );
}
