// A 4-point scale. Use these instead of loose numbers, so screens keep the same rhythm.
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

/** The smallest size anything tappable may have (Android and iOS guidelines). */
export const MIN_TOUCH = 44;
