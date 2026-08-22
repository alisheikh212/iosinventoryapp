/**
 * Design tokens for a tool used outdoors, in sunlight, with dirty hands.
 *
 * Constraints from docs/PRD.md §8, enforced here rather than left to
 * individual screens:
 *   - no type size below 17pt
 *   - no touch target below 56pt
 *   - high-contrast dark-on-light; no gradients, no glass, no grey-on-grey
 *
 * Light only at MVP. A half-finished dark theme reads worse in sunlight than
 * a deliberate light one, so `userInterfaceStyle` is pinned to light in
 * app.json rather than shipping an untested second palette.
 */

export const colors = {
  background: '#FFFFFF',
  surface: '#F3F4F6',
  surfaceSunken: '#E5E7EB',

  border: '#D1D5DB',
  borderStrong: '#9CA3AF',

  /** 16.1:1 on background. */
  text: '#111827',
  /** 7.6:1 on background — still comfortably readable outdoors. */
  textMuted: '#4B5563',
  textInverse: '#FFFFFF',

  /** Primary actions. Near-black reads as a tool, not a consumer app. */
  primary: '#111827',
  primaryPressed: '#374151',

  /** Voice and other high-emphasis accents. 5.1:1 with white text. */
  accent: '#C2410C',
  accentPressed: '#9A3412',

  success: '#15803D',
  danger: '#B91C1C',
  warning: '#B45309',

  /** Marks a field populated from a voice note. */
  voiceTint: '#FFF7ED',
} as const

/** 4pt base. Anything not on this scale is a mistake, not a refinement. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const

/** No size below 17. The scale has no smaller entry by design. */
export const fontSize = {
  body: 17,
  bodyLarge: 19,
  title: 22,
  heading: 28,
  display: 34,
} as const

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
} as const

/** Apple's HIG minimum is 44; this audience wears gloves. */
export const MIN_TOUCH_TARGET = 56

/** The primary call to action is deliberately larger than everything else. */
export const PRIMARY_CTA_HEIGHT = 64

export const theme = {
  colors,
  spacing,
  fontSize,
  fontWeight,
  radius,
  MIN_TOUCH_TARGET,
  PRIMARY_CTA_HEIGHT,
} as const

export type Theme = typeof theme
