import { formatCents, formatSignedCents } from "@/lib/money";
import { cn } from "@/lib/cn";

type Stat = {
  label: string;
  value: string;
  hint: string;
  tone: "neon" | "up" | "down";
};

const toneClasses: Record<Stat["tone"], string> = {
  neon: "text-gradient drop-shadow-[0_0_18px_rgb(34_211_238/0.4)]",
  up: "text-emerald-300",
  down: "text-rose-300",
};

export function StatCards({
  net,
  owedToYou,
  youOwe,
}: {
  net: number;
  owedToYou: number;
  youOwe: number;
}) {
  const stats: Stat[] = [
    {
      label: "Total balance",
      value: formatSignedCents(net),
      hint: net >= 0 ? "Overall, you are owed" : "Overall, you owe",
      tone: "neon",
    },
    { label: "You are owed", value: formatCents(owedToYou), hint: "Coming back to you", tone: "up" },
    { label: "You owe", value: formatCents(youOwe), hint: "To settle up", tone: "down" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      {stats.map((s, i) => (
        <div
          key={s.label}
          className={cn(
            "glass glow-edge min-w-0 rounded-2xl p-4 sm:p-5",
            // Phones: total balance on its own row, the other two side by side.
            i === 0 && "col-span-2 bg-cyan-300/5 sm:col-span-1",
          )}
        >
          <p className="text-[10px] font-semibold tracking-[0.15em] text-muted uppercase sm:text-xs">{s.label}</p>
          <p className={cn(
              "mt-2 font-display font-bold sm:text-3xl",
              i === 0 ? "text-3xl" : "text-lg",
              toneClasses[s.tone],
            )}>
            {s.value}
          </p>
          <p className="mt-1 text-xs text-muted">{s.hint}</p>
        </div>
      ))}
    </div>
  );
}
