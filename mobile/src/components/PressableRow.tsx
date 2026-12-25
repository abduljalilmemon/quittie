import type { ReactNode } from "react";
import { Pressable, StyleSheet } from "react-native";

import { colors, MIN_TOUCH, radius, space } from "@/theme";

type Props = {
  onPress: () => void;
  /** What a screen reader says for the whole row. */
  accessibilityLabel: string;
  children: ReactNode;
};

/** A tappable row in a list card: avatar, text, amount. Darkens slightly while pressed. */
export function PressableRow({ onPress, accessibilityLabel, children }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.sm + 2,
    minHeight: MIN_TOUCH,
    borderRadius: radius.md,
  },
  pressed: { backgroundColor: colors.background },
});
