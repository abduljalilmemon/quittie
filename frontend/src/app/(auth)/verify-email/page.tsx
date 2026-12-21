import type { Metadata } from "next";

import { AuthHeader } from "@/features/auth/components/AuthHeader";
import { VerifyEmailPanel } from "@/features/auth/components/VerifyEmailPanel";

export const metadata: Metadata = {
  title: "Verify your email",
};

export default function VerifyEmailPage() {
  return (
    <>
      <AuthHeader
        icon="✉"
        title="Check your inbox"
        subtitle="We sent you a link to verify your email address."
      />
      <VerifyEmailPanel />
    </>
  );
}
