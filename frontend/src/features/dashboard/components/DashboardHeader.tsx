"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useAppSession } from "@/features/session/AppSession";
import { config } from "@/lib/config";

export function DashboardHeader() {
  const { me } = useAppSession();
  const [notice, setNotice] = useState(false);

  return (
    <header className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[10px] tracking-[0.3em] text-accent uppercase sm:text-xs">
            Dashboard
          </p>
          <h1 className="mt-1 truncate text-2xl font-bold sm:text-3xl">
            Welcome back, <span className="text-gradient">{me?.name ?? "…"}</span>
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {config.authEnabled ? (
            <ButtonLink href="/expenses/new">+ Add expense</ButtonLink>
          ) : (
            <Button type="button" onClick={() => setNotice(true)}>
              + Add expense
            </Button>
          )}
          <Link
            href="/profile"
            aria-label="Profile"
            title="Profile"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-cyan-300/40 bg-gradient-to-br from-cyan-400/30 to-blue-600/30 font-semibold shadow-[0_0_18px_rgb(34_211_238/0.35)]"
          >
            {me?.name[0]?.toUpperCase() ?? "…"}
          </Link>
        </div>
      </div>
      {notice ? <Alert>Adding expenses is coming soon.</Alert> : null}
    </header>
  );
}
