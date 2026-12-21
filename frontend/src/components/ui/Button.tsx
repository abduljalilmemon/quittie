import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary";

const base =
  "group relative inline-flex items-center justify-center overflow-hidden rounded-xl px-4 py-2.5 text-sm font-semibold tracking-wide transition-all duration-200 sm:px-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<Variant, string> = {
  // Neon gradient with a glow and a light sweep.
  primary:
    "bg-gradient-to-r from-cyan-300 via-sky-400 to-blue-500 text-brand shadow-[0_0_24px_rgb(34_211_238/0.45)] hover:-translate-y-0.5 hover:shadow-[0_0_36px_rgb(34_211_238/0.7)] active:translate-y-0",
  // Glass with a cyan edge.
  secondary:
    "border border-cyan-300/30 bg-white/5 text-ink backdrop-blur hover:border-cyan-300/70 hover:bg-cyan-300/10 hover:shadow-[0_0_20px_rgb(34_211_238/0.25)]",
};

// Light sweep across primary buttons.
function Shine({ variant }: { variant: Variant }) {
  if (variant !== "primary") return null;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-shine bg-gradient-to-r from-transparent via-white/60 to-transparent"
    />
  );
}

export function Button({
  variant = "primary",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; children: ReactNode }) {
  return (
    <button className={cn(base, variants[variant], className)} {...props}>
      <Shine variant={variant} />
      <span className="relative">{children}</span>
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; children: ReactNode }) {
  return (
    <Link className={cn(base, variants[variant], className)} {...props}>
      <Shine variant={variant} />
      <span className="relative">{children}</span>
    </Link>
  );
}
