"use client";

import { useState } from "react";

import { Button, ButtonLink } from "@/components/ui/Button";
import { config } from "@/lib/config";

import { logOut } from "../api";

export function LogOutButton() {
  const [pending, setPending] = useState(false);

  if (!config.authEnabled) {
    return (
      <ButtonLink href="/login" variant="secondary">
        Log out
      </ButtonLink>
    );
  }
  // <AppSession> notices the logout and opens /login.
  return (
    <Button
      type="button"
      variant="secondary"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await logOut().finally(() => setPending(false));
      }}
    >
      {pending ? "Logging out…" : "Log out"}
    </Button>
  );
}
