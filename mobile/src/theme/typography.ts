import type { TextStyle } from "react-native";

// Space Grotesk for headings and amounts, Inter for everything you read.
// The names are the keys the fonts are loaded under (src/app/_layout.tsx).
export const fonts = {
  body: "Inter_400Regular",
  bodyMedium: "Inter_500Medium",
  bodySemiBold: "Inter_600SemiBold",
  display: "SpaceGrotesk_700Bold",
  displaySemiBold: "SpaceGrotesk_600SemiBold",
} as const;

// With custom fonts on Android, set the weight through the font file, not fontWeight.
export const textStyles = {
  display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.5 },
  title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28 },
  heading: { fontFamily: fonts.displaySemiBold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodySemiBold, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  // Amounts: tabular figures, so columns of numbers line up.
  amount: { fontFamily: fonts.display, fontSize: 17, lineHeight: 22, fontVariant: ["tabular-nums"] },
  amountLarge: {
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1,
    fontVariant: ["tabular-nums"],
  },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof textStyles;
