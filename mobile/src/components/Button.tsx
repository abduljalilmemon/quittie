import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from "react-native";

import { colors, fonts, radius, space, type ColorName } from "@/theme";

import { AppText } from "./AppText";

type Variant = "primary" | "secondary" | "outline" | "settle" | "danger";

const look: Record<Variant, { background: ColorName; pressed: ColorName; text: ColorName; border?: ColorName }> = {
  primary: { background: "primary", pressed: "primaryPressed", text: "onPrimary" },
  secondary: { background: "primarySoft", pressed: "border", text: "primaryPressed" },
  outline: { background: "surface", pressed: "background", text: "ink", border: "border" },
  settle: { background: "settled", pressed: "settled", text: "ink" }, // "I've paid"
  danger: { background: "negative", pressed: "negativeStrong", text: "onPrimary" }, // "Pay 18,20 €"
};

type Props = Omit<PressableProps, "children" | "style"> & {
  label: string;
  variant?: Variant;
  loading?: boolean;
  /** Stretch to the full width of the parent. */
  block?: boolean;
};

export function Button({ label, variant = "primary", loading = false, block = false, disabled, ...rest }: Props) {
  const { background, pressed, text, border } = look[variant];
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: loading }}
      disabled={inactive}
      style={({ pressed: isPressed }) => [
        styles.base,
        block && styles.block,
        { backgroundColor: colors[isPressed ? pressed : background] },
        border && { borderWidth: 1.5, borderColor: colors[border] },
        inactive && styles.inactive,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={colors[text]} />
      ) : (
        <AppText color={text} style={styles.label}>
          {label}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    paddingHorizontal: space.xxl,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  block: { alignSelf: "stretch" },
  inactive: { opacity: 0.5 },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 16 },
});
