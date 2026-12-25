import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { LoginForm } from "@/features/auth/components/LoginForm";

export default function LoginScreen() {
  return (
    <AuthLayout title={"Split the bill.\nStay quitt."} subtitle="Shared costs with friends, flatmates and trips.">
      <LoginForm />
    </AuthLayout>
  );
}
