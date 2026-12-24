import { cn } from "@/lib/cn";
import { formatCents, formatSignedCents } from "@/lib/money";

// Money in green (owed to you) or pink (you owe). Cents in, formatted euros out.
export function Amount({
  cents,
  signed,
  className,
}: {
  cents: number;
  signed?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "font-semibold tabular-nums",
        cents > 0 && "text-emerald-300",
        cents < 0 && "text-rose-300",
        cents === 0 && "text-muted",
        className,
      )}
    >
      {signed ? formatSignedCents(cents) : formatCents(Math.abs(cents))}
    </span>
  );
}
