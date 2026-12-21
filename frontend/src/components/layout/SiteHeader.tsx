import Link from "next/link";

import { ButtonLink } from "@/components/ui/Button";

import { Logo } from "./Logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-ocean-950/40 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6 sm:py-4">
        <Link href="/" aria-label="Quittie home">
          <Logo />
        </Link>
        <nav className="flex items-center gap-2">
          <ButtonLink href="/login" variant="secondary">
            Log in
          </ButtonLink>
          <ButtonLink href="/signup">
            Sign up
          </ButtonLink>
        </nav>
      </div>
    </header>
  );
}
