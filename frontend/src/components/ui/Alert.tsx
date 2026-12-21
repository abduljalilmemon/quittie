import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type Tone = "info" | "error";

const tones: Record<Tone, string> = {
  info: "border-amber-200 bg-amber-50 text-amber-900",
  error: "border-red-200 bg-red-50 text-danger",
};

export function Alert({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <div role="status" className={cn("rounded-lg border px-4 py-3 text-sm", tones[tone])}>
      {children}
    </div>
  );
}
