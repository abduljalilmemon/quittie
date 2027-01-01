import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import type { Expense } from "@/api/types";
import { AmountText } from "@/components/AmountText";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { nameFor } from "@/features/groups/people";
import { formatCents } from "@/lib/money";
import { MIN_TOUCH, space } from "@/theme";

import { involvesYou, paidText, splitLabel } from "../format";

function spokenNet(expense: Expense, meId: string | undefined): string {
  if (!involvesYou(expense, meId)) return "you're not part of it";
  const net = expense.your_net_cents;
  if (net > 0) return `you get back ${formatCents(net)}`;
  if (net < 0) return `you owe ${formatCents(-net)}`;
  return "it evens out for you";
}

/** One expense: title, who paid, and what it means for you. Tap to see how it was split. */
export function ExpenseRow({ expense, meId }: { expense: Expense; meId: string | undefined }) {
  const [open, setOpen] = useState(false);
  const mine = involvesYou(expense, meId);

  return (
    <View>
      <Pressable
        onPress={() => setOpen((value) => !value)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${expense.title}, ${paidText(expense, meId)}, ${spokenNet(expense, meId)}`}
        accessibilityHint={open ? "Hides the split" : "Shows how it was split"}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <Avatar id={expense.paid_by.id} name={expense.paid_by.name} size={40} shape="square" />
        <View style={styles.text}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {expense.title}
          </AppText>
          <AppText variant="caption" color="muted" numberOfLines={1}>
            {paidText(expense, meId)}
          </AppText>
        </View>
        {mine ? (
          <AmountText cents={expense.your_net_cents} signed />
        ) : (
          <AppText variant="caption" color="muted">
            not in it
          </AppText>
        )}
      </Pressable>

      {open ? (
        <View style={styles.details}>
          <AppText variant="label" color="muted">
            {splitLabel(expense.split_type)}
          </AppText>
          {expense.shares.map((share) => (
            <View key={share.user.id} style={styles.share}>
              <AppText style={styles.grow} numberOfLines={1} color={share.user.deleted ? "muted" : "ink"}>
                {nameFor(share.user, meId)}
                {expense.split_type === "shares" && share.weight ? (
                  <AppText color="muted">{`  ×${share.weight}`}</AppText>
                ) : null}
              </AppText>
              <AmountText cents={share.amount_cents} />
            </View>
          ))}
          {expense.created_by.id !== expense.paid_by.id ? (
            <AppText variant="caption" color="muted">
              Added by {nameFor(expense.created_by, meId)}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm + 2, minHeight: MIN_TOUCH },
  pressed: { opacity: 0.7 },
  text: { flex: 1, gap: 2 },
  details: {
    marginLeft: 40 + space.md, // under the text, past the avatar
    paddingBottom: space.md,
    gap: space.xs + 2,
  },
  share: { flexDirection: "row", alignItems: "center", gap: space.sm },
  grow: { flex: 1 },
});
