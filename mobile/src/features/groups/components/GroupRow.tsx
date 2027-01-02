import { router } from "expo-router";
import { StyleSheet, View } from "react-native";

import type { GroupSummary } from "@/api/types";
import { AmountText } from "@/components/AmountText";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { BalanceChip } from "@/components/BalanceChip";
import { PressableRow } from "@/components/PressableRow";
import { formatCents } from "@/lib/money";

function spokenBalance(cents: number): string {
  if (cents > 0) return `you are owed ${formatCents(cents)}`;
  if (cents < 0) return `you owe ${formatCents(-cents)}`;
  return "settled";
}

export function membersText(count: number): string {
  return count === 1 ? "1 member" : `${count} members`;
}

/** One group in a list: emoji, name, member count and your balance in it. Opens the group. */
export function GroupRow({ group }: { group: GroupSummary }) {
  return (
    <PressableRow
      onPress={() => router.push({ pathname: "/groups/[id]", params: { id: group.id } })}
      accessibilityLabel={`${group.name}, ${membersText(group.member_count)}, ${spokenBalance(group.your_balance_cents)}`}
    >
      <Avatar id={group.id} name={group.name} label={group.emoji} shape="square" />
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {group.name}
        </AppText>
        <AppText variant="caption" color="muted">
          {membersText(group.member_count)}
        </AppText>
      </View>
      {group.your_balance_cents === 0 ? (
        <BalanceChip cents={0} />
      ) : (
        <AmountText cents={group.your_balance_cents} signed />
      )}
    </PressableRow>
  );
}

const styles = StyleSheet.create({
  text: { flex: 1, gap: 2 },
});
