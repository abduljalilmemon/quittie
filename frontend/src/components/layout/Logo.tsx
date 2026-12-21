import { useId } from "react";

import { cn } from "@/lib/cn";

/**
 * Quittie mark: a neon "Q" ring whose tail splits into two strokes
 * (a bill being split), with a small "settled" dot in the middle.
 */
export function LogoMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const ring = `ring-${id}`;
  const tail = `tail-${id}`;
  const glow = `glow-${id}`;

  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn("h-9 w-9", className)}>
      <defs>
        <linearGradient id={ring} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#a5f3fc" />
          <stop offset="0.5" stopColor="#22d3ee" />
          <stop offset="1" stopColor="#3b82f6" />
        </linearGradient>
        <linearGradient id={tail} x1="26" y1="26" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#22d3ee" />
          <stop offset="1" stopColor="#60a5fa" />
        </linearGradient>
        <filter id={glow} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Glass tile */}
      <rect x="1" y="1" width="46" height="46" rx="13" fill="#04173d" fillOpacity="0.55" />
      <rect x="1" y="1" width="46" height="46" rx="13" fill="none" stroke="#7ef0ff" strokeOpacity="0.35" />

      <g filter={`url(#${glow})`} strokeLinecap="round" fill="none">
        {/* Q ring, open at the bottom right where the tail starts */}
        <path
          d="M30.6 31.2 A10.5 10.5 0 1 1 33.3 25.6"
          stroke={`url(#${ring})`}
          strokeWidth="4"
        />
        {/* Split tail: two strokes going apart */}
        <path d="M28.5 28.5 L37.5 37.5" stroke={`url(#${tail})`} strokeWidth="4" />
        <path d="M31 31 L40.5 34" stroke={`url(#${tail})`} strokeWidth="2.6" strokeOpacity="0.9" />
      </g>
      {/* Settled dot */}
      <circle cx="23" cy="23" r="2.6" fill="#e0fbff" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-[0.18em] text-ink uppercase",
        className,
      )}
    >
      <LogoMark className="drop-shadow-[0_0_14px_rgb(34_211_238/0.55)]" />
      <span>
        Quitt<span className="text-gradient">ie</span>
      </span>
    </span>
  );
}
