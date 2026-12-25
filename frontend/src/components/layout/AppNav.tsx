"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ApiStatus } from "@/features/health/ApiStatus";
import { cn } from "@/lib/cn";
import { config } from "@/lib/config";

import { Logo } from "./Logo";
import { isActive, navItems, type NavItem } from "./navItems";

function NavEntry({ item, active, compact }: { item: NavItem; active: boolean; compact?: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex items-center rounded-xl font-medium transition-all",
        compact ? "min-w-0 flex-1 flex-col gap-1 py-2" : "gap-3 px-3 py-2.5",
        active
          ? "bg-cyan-300/10 text-ink shadow-[inset_0_0_0_1px_rgb(126_240_255/0.3),0_0_20px_rgb(34_211_238/0.15)]"
          : "text-muted hover:bg-white/5 hover:text-ink",
      )}
    >
      <span aria-hidden className={cn("text-lg leading-none", active && "text-neon")}>
        {item.icon}
      </span>
      <span className={cn("truncate", compact ? "text-[10px]" : "text-sm")}>{item.label}</span>
      {active && !compact ? (
        <span className="ml-auto h-1.5 w-1.5 rounded-full bg-neon shadow-[0_0_8px_#22d3ee]" />
      ) : null}
    </Link>
  );
}

// Sidebar on large screens.
export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="glass sticky top-4 m-4 mr-0 hidden h-[calc(100dvh-2rem)] w-64 shrink-0 flex-col rounded-3xl p-4 lg:flex">
      <Link href="/dashboard" className="px-2 py-2">
        <Logo />
      </Link>
      <nav className="mt-8 flex flex-col gap-1" aria-label="Main">
        {navItems.map((item) => (
          <NavEntry key={item.href} item={item} active={isActive(pathname, item.href)} />
        ))}
      </nav>
      <div className="mt-auto rounded-2xl border border-line bg-cyan-300/5 p-4">
        <p className="font-display text-[10px] tracking-[0.25em] text-accent uppercase">Beta</p>
        <p className="mt-1 text-xs text-muted">
          {config.authEnabled
            ? "You pay in your banking app or PayPal. Quittie never moves money."
            : "You are looking at demo data."}
        </p>
        <div className="mt-2">
          <ApiStatus />
        </div>
      </div>
    </aside>
  );
}

// Bottom tab bar on phones and tablets.
export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="glass fixed inset-x-3 bottom-3 z-20 flex gap-1 rounded-2xl p-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      {navItems
        .filter((item) => !item.desktopOnly)
        .map((item) => (
          <NavEntry key={item.href} item={item} active={isActive(pathname, item.href)} compact />
        ))}
    </nav>
  );
}
