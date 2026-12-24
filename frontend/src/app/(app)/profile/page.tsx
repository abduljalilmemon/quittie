import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LogOutButton } from "@/features/auth/components/LogOutButton";
import { LiveProfileGroups } from "@/features/profile/components/LiveProfileGroups";
import { PaymentDetails } from "@/features/profile/components/PaymentDetails";
import { ProfileCard } from "@/features/profile/components/ProfileCard";
import { config } from "@/lib/config";
import { myTotals } from "@/lib/demo/balances";
import { ME, expenses, groups } from "@/lib/demo/data";
import { formatCents } from "@/lib/money";

export const metadata: Metadata = {
  title: "Profile",
};

export default function ProfilePage() {
  const myGroups = groups.filter((g) => g.memberIds.includes(ME));
  const paidByMe = expenses.filter((e) => e.paidBy === ME);
  const { owedToYou, youOwe } = myTotals();

  const stats = [
    { label: "Groups", value: String(myGroups.length) },
    { label: "Expenses paid", value: String(paidByMe.length) },
    { label: "You paid", value: formatCents(paidByMe.reduce((s, e) => s + e.amountCents, 0)) },
    { label: "Open balance", value: formatCents(owedToYou + youOwe) },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader eyebrow="Profile" title="Your profile" />

      <ProfileCard />

      {config.authEnabled ? null : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <li key={s.label} className="glass rounded-2xl p-4">
              <p className="text-[10px] font-semibold tracking-[0.15em] text-muted uppercase">{s.label}</p>
              <p className="mt-1 font-display text-lg font-bold sm:text-xl">{s.value}</p>
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <PaymentDetails />

        {config.authEnabled ? (
          <LiveProfileGroups />
        ) : (
          <Card title="Your groups">
            <ul className="space-y-2">
              {myGroups.map((g) => (
                <li key={g.id}>
                  <Link
                    href={`/groups/${g.id}`}
                    className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3 text-sm hover:bg-cyan-300/5"
                  >
                    <span aria-hidden>{g.emoji}</span>
                    <span className="flex-1 font-medium">{g.name}</span>
                    <span className="text-xs text-muted">{g.memberIds.length} members</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <ButtonLink href="/settings" variant="secondary">
          ⚙ Settings
        </ButtonLink>
        <LogOutButton />
      </div>
    </div>
  );
}
