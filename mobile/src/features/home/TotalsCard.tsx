import { StyleSheet, View } from "react-native";

import type { Dashboard } from "@/api/types";
import { AppText } from "@/components/AppText";
import { formatCents, formatSignedCents } from "@/lib/money";
import { colors, radius, space, textStyles } from "@/theme";

import { netHeadline } from "./greeting";

/** The ink card at the top of home: your net balance over all groups, then both sides of it. */
export function TotalsCard({ totals }: { totals: Dashboard["totals"] }) {
  const net = totals.net_cents;
  return (
    <View style={styles.card}>
      <View style={styles.circle} />
      <View style={styles.net} accessible accessibilityLabel={`${netHeadline(net)} ${net ? formatCents(Math.abs(net)) : ""}`}>
        <AppText color="onInkMuted">{netHeadline(net)}</AppText>
        <AppText variant="amountLarge" color="onInk">
          {net ? formatSignedCents(net) : formatCents(0)}
        </AppText>
      </View>
      <View style={styles.tiles}>
        <View style={styles.tile} accessible accessibilityLabel={`Owed to you ${formatCents(totals.owed_to_you_cents)}`}>
          <AppText variant="caption" color="onInkMuted">
            ↑ Owed to you
          </AppText>
          <AppText style={[textStyles.amount, totals.owed_to_you_cents ? styles.positive : styles.zero]}>{formatCents(totals.owed_to_you_cents)}</AppText>
        </View>
        <View style={styles.tile} accessible accessibilityLabel={`You owe ${formatCents(totals.you_owe_cents)}`}>
          <AppText variant="caption" color="onInkMuted">
            ↓ You owe
          </AppText>
          <AppText style={[textStyles.amount, totals.you_owe_cents ? styles.negative : styles.zero]}>{formatCents(totals.you_owe_cents)}</AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.ink,
    borderRadius: radius.xl + 2,
    padding: space.xl + 2,
    gap: space.lg,
    overflow: "hidden",
  },
  // Decoration only, like the login screen.
  circle: {
    position: "absolute",
    right: -30,
    top: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: colors.primary,
  },
  net: { gap: space.xs },
  tiles: { flexDirection: "row", gap: space.sm + 2 },
  tile: { flex: 1, backgroundColor: colors.inkSoft, borderRadius: radius.md, padding: space.md, gap: 2 },
  positive: { color: colors.positiveOnInk },
  negative: { color: colors.negativeOnInk },
  // Nothing owed either way: no money color.
  zero: { color: colors.onInk },
});
