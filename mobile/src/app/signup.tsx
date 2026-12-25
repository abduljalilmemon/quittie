import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { SignupForm } from "@/features/auth/components/SignupForm";

export default function SignupScreen() {
  return (
    <AuthLayout title="Welcome to Quittie" subtitle="Split costs, see who owes whom, pay back in a tap.">
      <SignupForm />
    </AuthLayout>
  );
}
