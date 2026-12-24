"use client";

import { useState } from "react";

import { Button } from "./Button";

// A button for an action that is not built yet: shows a short message when pressed.
export function ComingSoonButton({
  label,
  message,
  variant = "primary",
}: {
  label: string;
  message: string;
  variant?: "primary" | "secondary";
}) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative inline-flex flex-col items-end">
      <Button type="button" variant={variant} onClick={() => setShown(true)}>
        {label}
      </Button>
      {shown ? (
        <span
          role="status"
          className="absolute top-full right-0 z-10 mt-2 w-56 rounded-xl border border-cyan-300/30 bg-ocean-900/95 px-3 py-2 text-xs text-ink shadow-lg backdrop-blur"
        >
          {message}
        </span>
      ) : null}
    </span>
  );
}
