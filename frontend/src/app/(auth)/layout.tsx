import Link from "next/link";

import { Logo } from "@/components/layout/Logo";

// Layout for all auth pages (login, signup, forgot/reset password, verify email):
// a centered card, no site header.
// "(auth)" is a route group, so it does not appear in the URL (/login, not /(auth)/login).
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-brand-light/50 px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 flex justify-center sm:mb-8">
          <Logo />
        </Link>
        <div className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
          {children}
        </div>
      </div>
    </main>
  );
}
