// Main navigation of the signed-in app. Pages marked `soon` don't exist yet.
export type NavItem = {
  href: string;
  label: string;
  icon: string;
  soon?: boolean;
};

export const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "◈" },
  { href: "/groups", label: "Groups", icon: "◎", soon: true },
  { href: "/expenses", label: "Expenses", icon: "▤", soon: true },
  { href: "/settle-up", label: "Settle up", icon: "⇄", soon: true },
  { href: "/profile", label: "Profile", icon: "◉", soon: true },
];
