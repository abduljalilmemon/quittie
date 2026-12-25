import { MobileNav, Sidebar } from "@/components/layout/AppNav";
import { AppSession } from "@/features/session/AppSession";
import { config } from "@/lib/config";

// Layout for the signed-in app (dashboard, and later groups, expenses, ...):
// sidebar on large screens, bottom tab bar on phones.
// "(app)" is a route group, so it does not appear in the URL.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppSession>
      <div className="flex flex-1">
        <Sidebar />
        <div className="min-w-0 flex-1 px-4 pt-4 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-8">
          {/* Phones don't have the sidebar, which says the same. */}
          <p className="mb-3 text-xs text-muted lg:hidden">
            {config.authEnabled
              ? "Beta: you pay in your banking app or PayPal, Quittie never moves money."
              : "Beta: you are looking at demo data."}
          </p>
          {children}
        </div>
        <MobileNav />
      </div>
    </AppSession>
  );
}
