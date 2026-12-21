"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";

import { useAuthForm } from "../lib/useAuthForm";
import { validateLogin } from "../lib/validation";
import type { LoginValues } from "../types";

export function LoginForm() {
  const [notice, setNotice] = useState<string | null>(null);
  const { pending, field, onSubmit } = useAuthForm<LoginValues>(
    { email: "", password: "" },
    validateLogin,
    async () => {
      // TODO: call the login API once the backend has one.
      setNotice("Login is not connected to the backend yet.");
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
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Logging in…" : "Log in"}
      </Button>
      {notice ? <Alert>{notice}</Alert> : null}
      <p className="pt-2 text-center text-sm text-muted">
        No account yet?{" "}
        <Link href="/signup" className="font-semibold text-accent hover:underline">
          Sign up
        </Link>
      </p>
    </form>
  );
}
