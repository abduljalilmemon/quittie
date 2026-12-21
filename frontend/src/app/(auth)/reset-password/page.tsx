import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthHeader } from "@/features/auth/components/AuthHeader";
import { ResetPasswordForm } from "@/features/auth/components/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset password",
};

export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeader title="Set a new password" subtitle="Choose a password you don't use elsewhere." />
      {/* The form reads ?token= from the URL, so it renders in the browser. */}
      <Suspense fallback={<div className="mt-6 h-48 animate-pulse rounded-lg bg-white/10" />}>
        <ResetPasswordForm />
      </Suspense>
    </>
  );
}
