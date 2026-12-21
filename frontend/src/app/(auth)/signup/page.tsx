import type { Metadata } from "next";

import { AuthHeader } from "@/features/auth/components/AuthHeader";
import { SignupForm } from "@/features/auth/components/SignupForm";

export const metadata: Metadata = {
  title: "Sign up",
};

export default function SignupPage() {
  return (
    <>
      <AuthHeader title="Create your account" subtitle="Split bills with friends and stay quitt." />
      <SignupForm />
    </>
  );
}
