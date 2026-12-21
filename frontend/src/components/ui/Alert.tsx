import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type Tone = "info" | "error";

const tones: Record<Tone, string> = {
  info: "border-cyan-300/30 bg-cyan-300/10 text-ink shadow-[0_0_20px_rgb(34_211_238/0.12)]",
  error: "border-rose-300/40 bg-rose-500/15 text-rose-50",
};

export function Alert({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <div role="status" className={cn("rounded-xl border px-4 py-3 text-sm", tones[tone])}>
      {children}
    </div>
  );
}
