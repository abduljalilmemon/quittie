import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type Tone = "info" | "error";

const tones: Record<Tone, string> = {
  info: "border-white/30 bg-white/15 text-ink",
  error: "border-red-300/50 bg-red-500/20 text-red-50",
};

export function Alert({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <div role="status" className={cn("rounded-lg border px-4 py-3 text-sm", tones[tone])}>
      {children}
    </div>
  );
}
