import { StyleSheet, View } from "react-native";

import { colors, radius, space } from "@/theme";

import { AppText } from "./AppText";

type Props = {
  message: string | null;
  tone?: "error" | "info";
};

/** A message above a form: what went wrong, or what happens next. Read out by screen readers. */
export function FormAlert({ message, tone = "error" }: Props) {
  if (!message) return null;
  const error = tone === "error";
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.box, { backgroundColor: error ? colors.negativeSoft : colors.primarySoft }]}
    >
      <AppText variant="label" color={error ? "negativeStrong" : "primaryPressed"}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.sm, paddingHorizontal: space.lg, paddingVertical: space.md },
});
