import type { Metadata } from "next";

import { AuthHeader } from "@/features/auth/components/AuthHeader";
import { LoginForm } from "@/features/auth/components/LoginForm";

export const metadata: Metadata = {
  title: "Log in",
};

export default function LoginPage() {
  return (
    <>
      <AuthHeader title="Log in" subtitle="Welcome back. Log in to see your groups." />
      <LoginForm />
    </>
  );
}
