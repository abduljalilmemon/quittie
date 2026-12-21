import type { Metadata } from "next";

import { AuthHeader } from "@/features/auth/components/AuthHeader";
import { ForgotPasswordForm } from "@/features/auth/components/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot password",
};

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeader
        title="Forgot your password?"
        subtitle="Enter your email and we'll send you a link to set a new one."
      />
      <ForgotPasswordForm />
    </>
  );
}
