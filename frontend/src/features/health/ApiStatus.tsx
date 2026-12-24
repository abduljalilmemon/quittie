"use client";

import { useEffect, useState } from "react";

import { isApiHealthy } from "@/lib/api";
import { cn } from "@/lib/cn";

// Small "is the backend up?" line, from GET /health.
export function ApiStatus() {
  const [healthy, setHealthy] = useState<boolean | null>(null);

  useEffect(() => {
    let current = true;
    isApiHealthy().then((ok) => {
      if (current) setHealthy(ok);
    });
    return () => {
      current = false;
    };
  }, []);

  return (
    <span role="status" className="inline-flex items-center gap-2 text-xs text-muted">
      <span
        aria-hidden
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          healthy === null && "bg-muted",
          healthy === true && "bg-emerald-300",
          healthy === false && "bg-rose-300",
        )}
      />
      {healthy === null ? "Checking server…" : healthy ? "Server online" : "Server offline"}
    </span>
  );
}
