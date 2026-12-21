import { MobileNav, Sidebar } from "@/components/layout/AppNav";

// Layout for the signed-in app (dashboard, and later groups, expenses, ...):
// sidebar on large screens, bottom tab bar on phones.
// "(app)" is a route group, so it does not appear in the URL.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1">
      <Sidebar />
      <div className="min-w-0 flex-1 px-4 pt-4 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-8">
        {children}
      </div>
      <MobileNav />
    </div>
  );
}
