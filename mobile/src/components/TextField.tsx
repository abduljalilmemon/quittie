import { useState } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";

import { colors, fonts, radius, space } from "@/theme";

import { AppText } from "./AppText";

type Props = TextInputProps & {
  label: string;
  /** Shown under the field in coral, and read out by screen readers. */
  error?: string;
};

export function TextField({ label, error, onFocus, onBlur, style, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.negative : focused ? colors.primary : colors.border;

  return (
    <View style={styles.wrapper}>
      <AppText variant="label">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error}
        placeholderTextColor={colors.muted}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[styles.input, { borderColor, borderWidth: focused || error ? 2 : 1.5 }, style]}
        {...rest}
      />
      {error ? (
        <AppText variant="caption" color="negative" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: space.xs + 2 },
  input: {
    minHeight: 52,
    borderRadius: radius.sm + 2,
    paddingHorizontal: space.lg,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: fonts.body,
    fontSize: 16,
  },
});
