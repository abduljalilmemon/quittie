import type { Metadata } from "next";

import { SiteHeader } from "@/components/layout/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Page not found",
};

// Shown for any URL that has no page, and whenever notFound() is called.
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="glass flex w-full max-w-lg flex-col items-center rounded-3xl px-6 py-10 text-center sm:px-10">
        <p className="bg-gradient-to-b from-white to-accent bg-clip-text text-7xl font-bold text-transparent sm:text-8xl">404</p>
        <h1 className="mt-4 text-2xl font-semibold">Page not found</h1>
        <p className="mt-2 text-muted">
          This page doesn&apos;t exist or was moved. Nothing owed here.
        </p>
        <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <ButtonLink href="/">Back to home</ButtonLink>
          <ButtonLink href="/login" variant="secondary">
            Log in
          </ButtonLink>
        </div>
        </div>
      </main>
    </>
  );
}
