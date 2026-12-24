import { cn } from "@/lib/cn";

const sizes = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-20 w-20 text-3xl",
};

// Round neon avatar with the first letter of the name.
export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border border-cyan-300/40 bg-gradient-to-br from-cyan-400/30 to-blue-600/30 font-semibold text-ink shadow-[0_0_14px_rgb(34_211_238/0.3)]",
        sizes[size],
        className,
      )}
    >
      {name[0]?.toUpperCase()}
    </span>
  );
}

// Overlapping avatars for a group's members.
export function AvatarStack({ names, max = 4 }: { names: string[]; max?: number }) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return (
    <span className="flex -space-x-2">
      {shown.map((n) => (
        <Avatar key={n} name={n} size="sm" className="ring-2 ring-ocean-950" />
      ))}
      {rest > 0 ? (
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ocean-950/80 text-xs text-muted ring-2 ring-ocean-950">
          +{rest}
        </span>
      ) : null}
    </span>
  );
}
