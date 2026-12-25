import { StyleSheet, View } from "react-native";

import { formatCents, formatSignedCents } from "@/lib/money";
import { colors, radius, space, type ColorName } from "@/theme";

import { AppText } from "./AppText";

type Look = { background: ColorName; text: ColorName; label: string; spoken: string };

function lookFor(cents: number): Look {
  if (cents > 0) {
    return {
      background: "positiveSoft",
      text: "positiveStrong",
      label: `↑ ${formatSignedCents(cents)}`,
      spoken: `You are owed ${formatCents(cents)}`,
    };
  }
  if (cents < 0) {
    return {
      background: "negativeSoft",
      text: "negativeStrong",
      label: `↓ ${formatSignedCents(cents)}`,
      spoken: `You owe ${formatCents(-cents)}`,
    };
  }
  return { background: "settledSoft", text: "settledStrong", label: "✓ settled", spoken: "Settled" };
}

/** A balance as a pill: arrow, sign and color all say the same thing, for color-blind users too. */
export function BalanceChip({ cents }: { cents: number }) {
  const { background, text, label, spoken } = lookFor(cents);
  return (
    <View
      accessible
      accessibilityLabel={spoken}
      style={[styles.chip, { backgroundColor: colors[background] }]}
    >
      <AppText variant="label" color={text}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: "flex-start",
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
    borderRadius: radius.pill,
  },
});
