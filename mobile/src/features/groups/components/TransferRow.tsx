import { router } from "expo-router";
import { StyleSheet, View } from "react-native";

import type { GroupTransfer } from "@/api/types";
import { AmountText } from "@/components/AmountText";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { PressableRow } from "@/components/PressableRow";
import { formatCents } from "@/lib/money";

import { transferCentsFor, transferText } from "../people";

/**
 * A suggested payment on the home screen: "You owe Jonas · Berlin trip  −18,20 €".
 * Opens the group; paying (GiroCode, PayPal.me) comes with the settle-up screen.
 */
export function TransferRow({ transfer, meId }: { transfer: GroupTransfer; meId: string }) {
  const other = transfer.from_user.id === meId ? transfer.to_user : transfer.from_user;
  const text = transferText(transfer, meId);
  return (
    <PressableRow
      onPress={() => router.push({ pathname: "/groups/[id]", params: { id: transfer.group.id } })}
      accessibilityLabel={`${text} ${formatCents(transfer.amount_cents)}, ${transfer.group.name}`}
    >
      <Avatar id={other.id} name={other.name} />
      <View style={styles.text}>
        <AppText numberOfLines={1}>{text}</AppText>
        <AppText variant="caption" color="muted" numberOfLines={1}>
          {transfer.group.name}
        </AppText>
      </View>
      <AmountText cents={transferCentsFor(transfer, meId)} signed />
    </PressableRow>
  );
}

const styles = StyleSheet.create({
  text: { flex: 1, gap: 2 },
});
