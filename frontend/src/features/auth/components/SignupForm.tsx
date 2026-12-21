"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";

import { useAuthForm } from "../lib/useAuthForm";
import { MIN_PASSWORD_LENGTH, validateSignup } from "../lib/validation";
import type { SignupValues } from "../types";

export function SignupForm() {
  const router = useRouter();
  const { pending, field, onSubmit } = useAuthForm<SignupValues>(
    { name: "", email: "", password: "", confirmPassword: "" },
    validateSignup,
    async () => {
      // TODO: call the signup API once the backend has one. For now, go straight
      // to the "check your inbox" page that the real flow will show.
      router.push("/verify-email");
    },
  );

  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
      <FormField label="Name" autoComplete="name" placeholder="Your name" {...field("name")} />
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
        autoComplete="new-password"
        placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
        {...field("password")}
      />
      <FormField
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        placeholder="Type it again"
        {...field("confirmPassword")}
      />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creating account…" : "Sign up"}
      </Button>
      <p className="pt-2 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-accent hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
