import { StyleSheet, View } from "react-native";

import { colors, fonts, type ColorName } from "@/theme";

import { AppText } from "./AppText";

// Soft tints with their matching text color. Never teal or coral: those mean money,
// and a coral avatar next to someone who owes you would say the opposite.
const tones: { background: ColorName; text: ColorName }[] = [
  { background: "primarySoft", text: "primaryPressed" },
  { background: "settledSoft", text: "settledStrong" },
  { background: "skySoft", text: "skyStrong" },
  { background: "track", text: "ink" },
];

/** The same id always gets the same tone, so a person looks the same on every screen. */
export function toneIndex(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(hash) % tones.length;
}

export function initial(name: string): string {
  // Array.from splits by code point, so "Ömer" gives "Ö" and an emoji isn't cut in half.
  return (Array.from(name.trim())[0] ?? "?").toUpperCase();
}

type Props = {
  id: string;
  name: string;
  size?: number;
  /** Rounded square for groups, circle for people. */
  shape?: "circle" | "square";
  /** Shown instead of the initial, e.g. a group's emoji. */
  label?: string;
};

export function Avatar({ id, name, size = 44, shape = "circle", label }: Props) {
  const tone = tones[toneIndex(id)] ?? tones[0]!;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: shape === "circle" ? size / 2 : size * 0.3,
          backgroundColor: colors[tone.background],
        },
      ]}
    >
      <AppText color={tone.text} style={{ fontFamily: fonts.display, fontSize: size * 0.4 }}>
        {label ?? initial(name)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center" },
});
