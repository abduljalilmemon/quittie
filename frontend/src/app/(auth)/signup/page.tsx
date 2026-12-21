import type { Metadata } from "next";

import { SignupForm } from "@/features/auth/components/SignupForm";

export const metadata: Metadata = {
  title: "Sign up",
};

export default function SignupPage() {
  return (
    <>
      <h1 className="text-2xl font-bold">Create your account</h1>
      <p className="mt-1 text-muted">Split bills with friends and stay quitt.</p>
      <SignupForm />
    </>
  );
}
