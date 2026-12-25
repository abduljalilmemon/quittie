import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, space } from "@/theme";

type Props = {
  children: ReactNode;
  /** Scroll when the content is taller than the screen (default). */
  scroll?: boolean;
  /** Pull down to reload: the screen shows the spinner while `refreshing` is true. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Below a navigation header, which already keeps clear of the status bar. */
  underHeader?: boolean;
};

/** Every screen starts with this: safe-area insets, the mist background, the usual padding. */
export function Screen({ children, scroll = true, onRefresh, refreshing = false, underHeader = false }: Props) {
  return (
    <SafeAreaView style={styles.fill} edges={underHeader ? ["left", "right"] : ["top", "left", "right"]}>
      <KeyboardShift>
        {scroll ? (
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  colors={[colors.primary]}
                  tintColor={colors.primary}
                />
              ) : undefined
            }
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.content, styles.grow]}>{children}</View>
        )}
      </KeyboardShift>
    </SafeAreaView>
  );
}

/** Moves the content up when the keyboard opens, so the field you type in stays visible. */
export function KeyboardShift({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView style={styles.grow} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  grow: { flex: 1 },
  content: { padding: space.xl, gap: space.xl },
});
