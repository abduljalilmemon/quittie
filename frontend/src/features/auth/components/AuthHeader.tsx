import type { ReactNode } from "react";

// Title and subtitle at the top of every auth card.
export function AuthHeader({
  title,
  subtitle,
  icon,
}: {
  title: string;
  subtitle: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className={icon ? "text-center" : undefined}>
      {icon ? (
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-300/50 bg-gradient-to-br from-cyan-400/30 to-blue-600/30 text-2xl text-white shadow-[0_0_28px_rgb(34_211_238/0.5)]">
          {icon}
        </div>
      ) : null}
      <h1 className="text-gradient text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
      <p className="mt-1 text-sm text-muted sm:text-base">{subtitle}</p>
    </div>
  );
}
