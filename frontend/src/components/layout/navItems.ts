// Main navigation of the signed-in app.
export type NavItem = {
  href: string;
  label: string;
  icon: string;
  /** Hide from the phone bottom bar (reachable from Profile instead). */
  desktopOnly?: boolean;
};

export const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "◈" },
  { href: "/groups", label: "Groups", icon: "◎" },
  { href: "/expenses", label: "Expenses", icon: "▤" },
  { href: "/settle-up", label: "Settle up", icon: "⇄" },
  { href: "/profile", label: "Profile", icon: "◉" },
  { href: "/settings", label: "Settings", icon: "⚙", desktopOnly: true },
];

/** /groups/flat-4b still highlights "Groups". */
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
