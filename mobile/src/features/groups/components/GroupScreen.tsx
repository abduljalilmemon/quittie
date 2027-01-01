import { useQueryClient } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import type { Member } from "@/api/types";
import { AmountText } from "@/components/AmountText";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { BalanceChip } from "@/components/BalanceChip";
import { Card } from "@/components/Card";
import { FormAlert } from "@/components/FormAlert";
import { LoadState } from "@/components/LoadState";
import { Screen } from "@/components/Screen";
import { ExpenseList } from "@/features/expenses/components/ExpenseList";
import { InviteButton } from "@/features/invites/components/InviteButton";
import { useMe } from "@/features/profile/api";
import { formatCents, formatSignedCents } from "@/lib/money";
import { colors, space } from "@/theme";

import { groupKey, useGroup, useTransfers } from "../api";
import { nameFor } from "../people";

function spokenMember(name: string, cents: number): string {
  if (cents > 0) return `${name}, gets back ${formatCents(cents)}`;
  if (cents < 0) return `${name}, owes ${formatCents(-cents)}`;
  return `${name}, settled`;
}

function MemberTile({ member, meId }: { member: Member; meId: string | undefined }) {
  const name = nameFor(member, meId);
  return (
    <View style={styles.member} accessible accessibilityLabel={spokenMember(name, member.balance_cents)}>
      <Avatar id={member.id} name={member.name} size={40} />
      <AppText variant="caption" numberOfLines={1} color={member.deleted ? "muted" : "ink"}>
        {name}
      </AppText>
      <AppText variant="label" color={member.balance_cents > 0 ? "positive" : member.balance_cents < 0 ? "negative" : "ink"}>
        {member.balance_cents ? formatSignedCents(member.balance_cents) : formatCents(0)}
      </AppText>
    </View>
  );
}

/** A group: your balance, everyone's balance, the fewest payments to settle, and the expenses. */
export function GroupScreen({ id }: { id: string }) {
  const group = useGroup(id);
  const transfers = useTransfers(id);
  const me = useMe();
  const meId = me.data?.id;
  const [inviteError, setInviteError] = useState<string | null>(null);

  const queryClient = useQueryClient();
  // Everything under ["groups", id]: the group, its transfers and its expenses.
  const refresh = () => void queryClient.invalidateQueries({ queryKey: groupKey(id) });

  return (
    <Screen underHeader onRefresh={refresh} refreshing={group.isRefetching}>
      <Stack.Screen
        options={{
          title: group.data ? `${group.data.emoji} ${group.data.name}` : "",
          headerRight: () =>
            group.data ? (
              <InviteButton groupId={id} groupName={group.data.name} onError={setInviteError} />
            ) : null,
        }}
      />
      <FormAlert message={inviteError} />
      <LoadState pending={group.isPending} error={group.error} onRetry={refresh} />

      {group.data ? (
        <Card style={styles.card}>
          <View style={styles.yourBalance}>
            <AppText color="muted" style={styles.grow}>
              Your balance in this group
            </AppText>
            <BalanceChip cents={group.data.your_balance_cents} />
          </View>
          <View style={styles.members}>
            {group.data.members.map((member) => (
              <MemberTile key={member.id} member={member} meId={meId} />
            ))}
          </View>
          {transfers.data && transfers.data.length > 0 ? (
            <View style={styles.transfers}>
              <AppText variant="label" color="muted">
                Fewest payments to settle
              </AppText>
              {transfers.data.map((t) => (
                <View key={`${t.from_user.id}-${t.to_user.id}`} style={styles.transfer}>
                  <AppText style={styles.grow}>
                    {nameFor(t.from_user, meId)} → {nameFor(t.to_user, meId)}
                  </AppText>
                  <AmountText cents={t.amount_cents} />
                </View>
              ))}
            </View>
          ) : null}
        </Card>
      ) : null}

      {group.data && group.data.members.length === 1 ? (
        <Card>
          <AppText color="muted">
            {"You're the only one here so far. Tap Invite to send the others a link."}
          </AppText>
        </Card>
      ) : null}

      {group.data ? (
        <View style={styles.section}>
          <AppText variant="heading" accessibilityRole="header">
            Expenses
          </AppText>
          <ExpenseList groupId={id} meId={meId} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  section: { gap: space.md },
  yourBalance: { flexDirection: "row", alignItems: "center", gap: space.sm },
  grow: { flex: 1 },
  members: { flexDirection: "row", flexWrap: "wrap", rowGap: space.md },
  member: { width: "25%", alignItems: "center", gap: space.xs, paddingHorizontal: 2 },
  transfers: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: space.md, gap: space.sm },
  transfer: { flexDirection: "row", alignItems: "center", gap: space.sm },
});
