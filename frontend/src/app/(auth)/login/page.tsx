import type { Metadata } from "next";

import { LoginForm } from "@/features/auth/components/LoginForm";

export const metadata: Metadata = {
  title: "Log in",
};

export default function LoginPage() {
  return (
    <>
      <h1 className="text-2xl font-bold">Log in</h1>
      <p className="mt-1 text-muted">Welcome back. Log in to see your groups.</p>
      <LoginForm />
    </>
  );
}
