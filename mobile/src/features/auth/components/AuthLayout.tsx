import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/AppText";
import { LogoMark } from "@/components/LogoMark";
import { KeyboardShift } from "@/components/Screen";
import { colors, radius, space } from "@/theme";

type Props = {
  title: string;
  subtitle: string;
  children: ReactNode;
};

/** The login, sign-up and password screens: the ink card from the design, then the form. */
export function AuthLayout({ title, subtitle, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.fill}>
      <StatusBar style="light" />
      <KeyboardShift>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + space.xxl }}>
          <View style={[styles.hero, { paddingTop: insets.top + space.xxxl }]}>
            {/* Decoration only: the violet and sunflower circles from the design. */}
            <View style={[styles.circle, styles.violet]} />
            {/* Level with the logo, so a title of any length stays clear of it. */}
            <View style={[styles.circle, styles.sun, { top: insets.top + space.xxxl + 2 }]} />
            <LogoMark />
            <AppText variant="display" color="onInk" accessibilityRole="header">
              {title}
            </AppText>
            <AppText color="onInkMuted">{subtitle}</AppText>
          </View>
          <View style={styles.body}>{children}</View>
        </ScrollView>
      </KeyboardShift>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  hero: {
    backgroundColor: colors.ink,
    paddingHorizontal: space.xxl + 4,
    paddingBottom: space.xxxl + 4,
    borderBottomLeftRadius: radius.xl + 8,
    borderBottomRightRadius: radius.xl + 8,
    gap: space.lg,
    overflow: "hidden",
  },
  circle: { position: "absolute", borderRadius: 999 },
  violet: { width: 180, height: 180, right: -40, top: -30, backgroundColor: colors.primary },
  sun: { width: 64, height: 64, right: 72, backgroundColor: colors.settled },
  body: { padding: space.xxl + 4, gap: space.lg },
});
