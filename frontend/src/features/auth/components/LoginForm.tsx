"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { config } from "@/lib/config";
import { useForm } from "@/lib/useForm";

import { finishEmailLink, logIn, resendVerification } from "../api";
import { afterLoginPath } from "../lib/pendingInvite";
import { validateLogin } from "../lib/validation";
import type { LoginValues } from "../types";

// Demo (no Supabase settings): "Log in" always opens the dashboard.
const skipValidation = () => ({});

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const expired = params.get("expired") !== null;
  const deleted = params.get("deleted") !== null;
  const [linkError, setLinkError] = useState<string | null>(null);
  const [resent, setResent] = useState<string | null>(null);
  const { values, formError, pending, field, onSubmit } = useForm<LoginValues>(
    { email: "", password: "" },
    config.authEnabled ? validateLogin : skipValidation,
    async ({ email, password }) => {
      setLinkError(null);
      setResent(null);
      if (config.authEnabled) await logIn(email, password);
      router.push(config.authEnabled ? afterLoginPath() : "/dashboard");
    },
  );

  // The link in the verification email opens this page and logs the user in.
  // Someone who is already logged in goes straight on, too.
  useEffect(() => {
    if (!config.authEnabled) return;
    let current = true;
    finishEmailLink().then(
      (loggedIn) => {
        if (current && loggedIn) router.replace(afterLoginPath());
      },
      (err: Error) => {
        if (current) setLinkError(err.message);
      },
    );
    return () => {
      current = false;
    };
  }, [router]);

  const resend = async () => {
    try {
      await resendVerification(values.email);
      setResent("We sent the email again. Check your inbox.");
    } catch (err) {
      setResent((err as Error).message);
    }
  };

  const error = formError?.message ?? linkError;

  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
      <FormField
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        {...field("email")}
      />
      <FormField
        label="Password"
        type="password"
        autoComplete="current-password"
        placeholder="Your password"
        {...field("password")}
      />
      <div className="-mt-1 flex justify-end">
        <Link href="/forgot-password" className="text-sm font-medium text-accent hover:underline">
          Forgot password?
        </Link>
      </div>
      {error ? (
        <Alert tone="error">
          {error}
          {formError?.code === "email_not_confirmed" ? (
            <button type="button" onClick={resend} className="ml-1 font-semibold underline">
              Send it again
            </button>
          ) : null}
        </Alert>
      ) : expired ? (
        <Alert>Your login has ended. Please log in again.</Alert>
      ) : deleted ? (
        <Alert>Your account is deleted.</Alert>
      ) : null}
      {resent ? <Alert>{resent}</Alert> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Logging in…" : "Log in"}
      </Button>
      <p className="pt-2 text-center text-sm text-muted">
        No account yet?{" "}
        <Link href="/signup" className="font-semibold text-accent hover:underline">
          Sign up
        </Link>
      </p>
    </form>
  );
}
