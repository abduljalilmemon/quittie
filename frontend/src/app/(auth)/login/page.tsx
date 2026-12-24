import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthHeader } from "@/features/auth/components/AuthHeader";
import { LoginForm } from "@/features/auth/components/LoginForm";

export const metadata: Metadata = {
  title: "Log in",
};

export default function LoginPage() {
  return (
    <>
      <AuthHeader title="Log in" subtitle="Welcome back. Log in to see your groups." />
      {/* The form reads ?expired from the URL, so it renders in the browser. */}
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-xl bg-white/5" />}>
        <LoginForm />
      </Suspense>
    </>
  );
}
