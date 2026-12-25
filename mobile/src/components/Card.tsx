import { StyleSheet, View, type ViewProps } from "react-native";

import { colors, radius, space } from "@/theme";

/** A white panel with a soft border: the building block of every list and form. */
export function Card({ style, ...rest }: ViewProps) {
  return <View style={[styles.card, style]} {...rest} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.lg,
  },
});
