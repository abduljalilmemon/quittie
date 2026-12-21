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
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-white/40 bg-white/20 text-2xl text-white">
          {icon}
        </div>
      ) : null}
      <h1 className="text-xl font-bold sm:text-2xl">{title}</h1>
      <p className="mt-1 text-sm text-muted sm:text-base">{subtitle}</p>
    </div>
  );
}
