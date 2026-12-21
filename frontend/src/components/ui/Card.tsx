import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

// Glass panel with an optional title row.
export function Card({
  title,
  action,
  className,
  children,
}: {
  title?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("glass glow-edge rounded-2xl p-4 sm:p-6", className)}>
      {title ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-xs font-semibold tracking-[0.2em] text-accent uppercase">
            {title}
          </h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}
