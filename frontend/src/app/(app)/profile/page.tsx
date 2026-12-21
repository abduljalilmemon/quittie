import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/PageHeader";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ComingSoonButton } from "@/components/ui/ComingSoonButton";
import { myTotals } from "@/lib/demo/balances";
import { ME, expenses, groups, personById } from "@/lib/demo/data";
import { formatCents } from "@/lib/money";

export const metadata: Metadata = {
  title: "Profile",
};

export default function ProfilePage() {
  const me = personById(ME);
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

      <section className="glass glow-edge flex flex-col items-center gap-4 rounded-3xl p-6 text-center sm:flex-row sm:p-8 sm:text-left">
        <Avatar name={me.name} size="lg" className="shadow-[0_0_40px_rgb(34_211_238/0.45)]" />
        <div className="min-w-0 flex-1">
          <h2 className="text-gradient text-2xl font-bold">{me.name}</h2>
          <p className="text-sm text-muted">{me.email}</p>
          <p className="mt-2 inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-1 text-xs text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-neon" /> Member since Sep 2026
          </p>
        </div>
        <ComingSoonButton
          label="Edit profile"
          variant="secondary"
          message="Editing your profile is coming soon."
        />
      </section>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <li key={s.label} className="glass rounded-2xl p-4">
            <p className="text-[10px] font-semibold tracking-[0.15em] text-muted uppercase">{s.label}</p>
            <p className="mt-1 font-display text-lg font-bold sm:text-xl">{s.value}</p>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Payment details">
          <p className="mb-3 text-xs text-muted">
            Group members see these when they pay you back.
          </p>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] p-3">
              <dt className="text-muted">IBAN</dt>
              <dd className="font-mono">DE89 •••• •••• 3000</dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] p-3">
              <dt className="text-muted">PayPal.me</dt>
              <dd className="font-mono">{me.paypalMe ? `paypal.me/${me.paypalMe}` : "Not added"}</dd>
            </div>
          </dl>
        </Card>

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
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <ButtonLink href="/settings" variant="secondary">
          ⚙ Settings
        </ButtonLink>
        <ButtonLink href="/login" variant="secondary">
          Log out
        </ButtonLink>
      </div>
    </div>
  );
}
