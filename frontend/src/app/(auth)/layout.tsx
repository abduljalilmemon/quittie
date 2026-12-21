import Link from "next/link";

import { Logo } from "@/components/layout/Logo";

// Layout for the login and signup pages: a centered card, no site header.
// "(auth)" is a route group, so it does not appear in the URL (/login, /signup).
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-brand-light/50 px-4 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 flex justify-center">
          <Logo />
        </Link>
        <div className="rounded-2xl border border-line bg-white p-8 shadow-sm">
          {children}
        </div>
      </div>
    </main>
  );
}
