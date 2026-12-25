import { StyleSheet, View } from "react-native";

import { colors } from "@/theme";

/** The Quittie mark: a "Q" ring with a sunflower dot, the same idea as the web logo. */
export function LogoMark({ size = 52 }: { size?: number }) {
  const ring = size * 0.5;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.tile, { width: size, height: size, borderRadius: size * 0.28 }]}
    >
      <View
        style={[styles.ring, { width: ring, height: ring, borderRadius: ring / 2, borderWidth: size * 0.09 }]}
      >
        <View style={[styles.dot, { width: size * 0.12, height: size * 0.12, borderRadius: size * 0.06 }]} />
      </View>
      <View
        style={[
          styles.tail,
          { width: size * 0.22, height: size * 0.09, borderRadius: size * 0.05, right: size * 0.14, bottom: size * 0.2 },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  ring: { borderColor: colors.primary, alignItems: "center", justifyContent: "center" },
  dot: { backgroundColor: colors.settled },
  tail: { position: "absolute", backgroundColor: colors.settled, transform: [{ rotate: "45deg" }] },
});
