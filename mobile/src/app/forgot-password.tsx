import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { ForgotPasswordForm } from "@/features/auth/components/ForgotPasswordForm";

export default function ForgotPasswordScreen() {
  return (
    <AuthLayout title="No problem." subtitle="It happens to everyone.">
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
