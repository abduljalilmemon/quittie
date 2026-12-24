import type { Metadata } from "next";

import { AuthHeader } from "@/features/auth/components/AuthHeader";
import { ResetPasswordForm } from "@/features/auth/components/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset password",
};

export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeader title="Set a new password" subtitle="Choose a password you don't use elsewhere." />
      <ResetPasswordForm />
    </>
  );
}
