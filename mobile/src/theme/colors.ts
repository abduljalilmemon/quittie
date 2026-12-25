// The "Settled" palette. Every color has one meaning, so a balance reads at a glance:
// violet = action, teal = owed to you, coral = you owe, sunflower = settled.
// Teal and coral always come with a sign or arrow too, so they don't rely on color alone.
// Design: https://claude.ai/artifact/FovMk1rCYV3o6Rkbqwpaan
//
// Components use these names, never raw hex values, so a dark theme can swap the whole set later.

export const colors = {
  // Text and surfaces
  ink: "#14123A", // main text, the summary card
  inkSoft: "#24214F", // tiles on the summary card
  muted: "#5B5878", // secondary text (6.5:1 on white)
  onInk: "#FFFFFF", // text on ink
  onInkMuted: "#C9C5E8", // secondary text on ink
  background: "#F6F5FB", // "mist", the screen background
  surface: "#FFFFFF", // cards, inputs
  border: "#E6E3F3",
  divider: "#EFEDF7",
  track: "#ECEAF5", // background of segmented controls

  // Action
  primary: "#5B3FE4", // violet: buttons, links, focus
  primaryPressed: "#4329C4",
  primarySoft: "#EEEAFF",
  onPrimary: "#FFFFFF",

  // Owed to you
  positive: "#0A7C6B", // teal, 4.9:1 on white
  positiveStrong: "#075E52", // text on positiveSoft
  positiveSoft: "#DDF5EF",
  positiveOnInk: "#6EE7CF", // teal on the ink card

  // You owe
  negative: "#C2410C", // coral, 5.2:1 on white
  negativeStrong: "#9A330A", // text on negativeSoft
  negativeSoft: "#FFE8DC",
  negativeOnInk: "#FFA987", // coral on the ink card

  // Settled, highlights
  settled: "#FFC845", // sunflower, always with ink text on it
  settledStrong: "#6B4E00", // text on settledSoft
  settledSoft: "#FFF4D1",

  // Avatars only: a neutral sky tone, so avatars never borrow the money colors
  skySoft: "#E2ECFF",
  skyStrong: "#1E4DB7",
} as const;

export type ColorName = keyof typeof colors;
