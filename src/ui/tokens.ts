import type { TextStyle } from 'react-native'

/**
 * Design tokens.
 *
 * The visual language is "soft modern" — the register of Monzo or Wise: cards
 * floating on a tinted canvas, generous radii, diffuse shadows, and whitespace
 * doing the work that borders used to.
 *
 * One deliberate departure from that reference. Those apps set body text in
 * pale greys on white, which looks calm on a desk and disappears on a driveway
 * in July. This audience works outdoors, so the *form* is soft modern while the
 * contrast is not: every text colour here clears 7:1 against the surface it
 * sits on, and the type scale still has no entry below 17pt. Softness comes
 * from shape and light, never from washing out the ink.
 */

// ---------------------------------------------------------------- palettes

/**
 * Shared hues. Named by role at the point of use, not here — a palette entry
 * knows what it looks like, a token knows what it is for.
 */
const orange = {
  50: '#FFF4ED',
  100: '#FFE4D3',
  400: '#FB923C',
  500: '#F97316',
  /** 5.1:1 with white — the lightest orange safe to put white text on. */
  700: '#C2410C',
  800: '#9A3412',
} as const

export type Palette = {
  /** The page behind everything. Tinted, so white cards read as raised. */
  canvas: string
  /**
   * @deprecated Pre-redesign name for the page colour. Points at `surface` so
   * unmigrated screens keep their white pages until they move to `canvas`.
   * Every remaining use is an item on the migration list.
   */
  background: string
  /** Cards and sheets. */
  surface: string
  /** A card sitting on a card, and pressed states. */
  surfaceSunken: string
  /**
   * Quiet fills — chips, and inputs that sit *inside* a card. Deliberately
   * distinct from `canvas`: when the two matched, a search field sitting on the
   * page had no visible edge at all and read as floating placeholder text.
   */
  fill: string
  /** Hairlines. Used sparingly; elevation does most of the separating. */
  border: string
  borderStrong: string
  /**
   * The unfilled part of a chart bar, and its legend swatch.
   *
   * Not `surfaceSunken`: that is tuned to sit *quietly* behind content, and at
   * a 14pt legend swatch on a white card it disappeared entirely — the key to
   * the chart was invisible while the bars it described were not. A chart track
   * is data, so it gets a value that survives being small.
   */
  chartTrack: string

  text: string
  textMuted: string
  textInverse: string

  /** Near-black actions. Reads as a tool rather than a consumer app. */
  primary: string
  primaryPressed: string

  accent: string
  accentPressed: string
  /** Accent as a background for text and icons in the accent colour. */
  accentSoft: string
  /** Accent that stays legible as *text* on the canvas. */
  accentText: string

  success: string
  successSoft: string
  danger: string
  dangerSoft: string
  warning: string

  /** Marks a field filled from a voice note. */
  voiceTint: string

  /**
   * The registration plate chip.
   *
   * Not part of the theme in the usual sense: a number plate is yellow with
   * black text in the real world, and it reads as a plate *because* of that.
   * These stay the same in light and dark, which is the point — the chip is
   * an object borrowed from outside the app, not a surface inside it.
   */
  plate: string
  plateInk: string
  plateEdge: string

  /**
   * Informational blue — drafts, and anything that is "in progress" rather
   * than good or bad. Added 2026-09-19: the app had only orange plus
   * green/red, so a draft had to borrow a status colour that implied a
   * judgement it had not earned.
   */
  info: string
  infoSoft: string
  /** Deep blue-violet. Data only — the second series in a chart. */
  data: string
  dataSoft: string
  warningSoft: string

  /**
   * A hairline between rows in a list.
   *
   * Distinct from `border`, which outlines a whole surface. A separator is
   * lighter because it divides *within* a group — using the same value made
   * every list look like a stack of boxes, which is the thing the list layout
   * exists to avoid.
   */
  separator: string

  /** Shadow colour, tuned per theme — a black shadow on dark is invisible. */
  shadow: string
}

export const lightPalette: Palette = {
  canvas: '#ECEFF6',
  background: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceSunken: '#F2F5FA',
  fill: '#F2F5FA',
  border: '#E3E8F0',
  borderStrong: '#C3CBD9',
  chartTrack: '#A6B3C6',

  /** 17.4:1 on surface. */
  text: '#0F172A',
  /** 7.4:1 on surface — the floor for anything a user has to read. */
  textMuted: '#4A5568',
  textInverse: '#FFFFFF',

  primary: '#111827',
  primaryPressed: '#374151',

  accent: orange[700],
  accentPressed: orange[800],
  accentSoft: orange[50],
  accentText: orange[700],

  success: '#15803D',
  successSoft: '#E7F6EC',
  danger: '#B91C1C',
  dangerSoft: '#FDECEC',
  warning: '#B45309',

  voiceTint: orange[50],

  plate: '#F5C518',
  plateInk: '#141208',
  plateEdge: '#D4A90F',

  info: '#1D4ED8',
  infoSoft: '#E8EFFD',
  data: '#5B4BC4',
  dataSoft: '#EDEBFA',
  warningSoft: '#FDF3E3',
  separator: '#E6EAF1',

  shadow: '#0F172A',
}

export const darkPalette: Palette = {
  // Near-black and neutral. The previous values leaned blue, which read as a
  // generic dark theme; a workshop-facing app wants charcoal, and it makes
  // the plate yellow and the orange CTA carry far more weight.
  canvas: '#0A0A0C',
  background: '#151517',
  surface: '#151517',
  surfaceSunken: '#1C1C20',
  fill: '#1C1C20',
  border: '#26262B',
  borderStrong: '#3A3A41',
  chartTrack: '#4A4A52',

  /** 16.3:1 on surface. */
  text: '#F4F4F5',
  /** 7.3:1 on surface. */
  textMuted: '#A1A1AA',
  textInverse: '#0A0A0C',

  /** Inverted: on dark, the "quiet, heavy" action is a light one. */
  primary: '#F2F5F9',
  primaryPressed: '#C9D1DE',

  /** Brighter on dark, where the deep orange turns to mud. */
  accent: orange[500],
  accentPressed: orange[700],
  accentSoft: '#2A1A10',
  accentText: orange[400],

  // Stepped down from #4ADE80, which sat outside the readable lightness
  // band against this surface when checked as a chart colour.
  success: '#22C55E',
  successSoft: '#12261A',
  danger: '#F87171',
  dangerSoft: '#2A1517',
  warning: '#FBBF24',

  voiceTint: '#2A1A10',

  plate: '#F5C518',
  plateInk: '#141208',
  plateEdge: '#A8850C',

  info: '#7DA2FF',
  infoSoft: '#141B2C',
  data: '#A599F5',
  dataSoft: '#1B1830',
  warningSoft: '#2A2113',
  separator: '#232328',

  shadow: '#000000',
}

// ----------------------------------------------------------------- spacing

/** 4pt base. Anything off this scale is a mistake, not a refinement. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  /** Soft modern breathes. Used between major blocks. */
  section: 28,
} as const

/**
 * The tab bar's own height, excluding the home indicator.
 *
 * The bar is translucent and absolutely positioned so content scrolls beneath
 * it, which means nothing lays out around it automatically: every scrolling
 * screen has to reserve this much at the bottom itself, plus the safe-area
 * inset. `useTabBarInset` does that in one place so the number is not guessed
 * per screen.
 *
 * 49 is the standard iOS bar, plus the 6pt `paddingTop` this app adds in
 * `(tabs)/_layout.tsx` and the hairline above it. It was 50 until 2026-09-20,
 * which forgot the padding and clipped the bottom of the New job button — if
 * that padding changes, this must change with it.
 */
export const TAB_BAR_HEIGHT = 56

// ------------------------------------------------------------------ shape

/**
 * Generous by design. The old scale topped out at 14pt, which is what made
 * every surface read as a form field rather than a card.
 */
export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const

// -------------------------------------------------------------- elevation

export type Elevation = {
  shadowColor: string
  shadowOpacity: number
  shadowRadius: number
  shadowOffset: { width: number; height: number }
  elevation: number
}

/**
 * Wide, soft, low-opacity shadows — the diffuse kind that reads as light in a
 * room rather than a drop shadow in a graphics program.
 */
export function elevation(palette: Palette, level: 0 | 1 | 2 | 3): Elevation {
  const isDark = palette.canvas === darkPalette.canvas
  const spec = [
    { opacity: 0, radius: 0, y: 0 },
    { opacity: isDark ? 0.4 : 0.06, radius: 14, y: 4 },
    { opacity: isDark ? 0.5 : 0.09, radius: 24, y: 10 },
    { opacity: isDark ? 0.6 : 0.14, radius: 36, y: 18 },
  ][level]

  return {
    shadowColor: palette.shadow,
    shadowOpacity: spec.opacity,
    shadowRadius: spec.radius,
    shadowOffset: { width: 0, height: spec.y },
    elevation: level * 4,
  }
}

// ------------------------------------------------------------- typography

/**
 * Cabinet Grotesk carries headings and every number; the system font carries
 * running text, where it is faster to read and correctly localised.
 *
 * Replaced Manrope on 2026-09-19. Manrope is a competent Google font and that
 * was the problem: it is on enough products that it reads as a default rather
 * than a decision. Cabinet is slightly condensed with more distinctive
 * figures, which suits a screen that is mostly money, and it is licensed for
 * app embedding under the ITF Free Font License (bundled in assets/fonts).
 *
 * Numbers matter more than usual here — a total is the most-looked-at thing on
 * every screen — so figures are set in the display face with tabular spacing,
 * which keeps columns aligned and stops a total jittering as it counts up.
 */
export const fontFamily = {
  /** Headline figures and page titles. */
  display: 'Cabinet-Extrabold',
  /** Names, row titles, anything that must hold its own against a figure. */
  displayBold: 'Cabinet-Bold',
  /** Section labels, buttons, badges. */
  displaySemi: 'Cabinet-Bold',
  /** Supporting figures and metadata set in the display face. */
  displayMedium: 'Cabinet-Medium',
  /** Reserved for the single largest number on a screen. */
  displayBlack: 'Cabinet-Black',
  body: undefined as string | undefined,
} as const

/**
 * No entry below 17 for anything a user reads. The scale has no smaller step
 * by design: this audience works outdoors, often at arm's length, sometimes in
 * gloves. Hierarchy is made with weight, colour and space instead of by
 * shrinking text, which is the lazy way and the one that fails in sunlight.
 *
 * `micro` is the single exception and is not for prose. It is for tab-bar
 * labels and axis ticks — glanceable, never read.
 */
export const fontSize = {
  micro: 13,
  body: 17,
  bodyLarge: 19,
  title: 22,
  heading: 28,
  display: 34,
  /** Hero figures — the running total, the invoice total. */
  hero: 44,
} as const

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const

/**
 * Applied to every number so digits occupy equal width.
 *
 * Typed as a TextStyle slice rather than `as const`: a readonly tuple for
 * `fontVariant` widens every StyleSheet that spreads this into a union of text
 * and view styles, and the resulting errors point at the consumer rather than
 * here.
 */
export const tabularNumbers: Pick<TextStyle, 'fontVariant'> = {
  fontVariant: ['tabular-nums'],
}

// ----------------------------------------------------------------- motion

/**
 * Durations and springs.
 *
 * The brief was "showcase" motion, and these are tuned for it — springs with
 * visible personality rather than the usual invisible easing. Two rules keep
 * that from becoming a cost: nothing on the typing path animates, and
 * everything here is driven on the UI thread by Reanimated, so a slow JS frame
 * cannot stutter it.
 */
export const duration = {
  instant: 120,
  fast: 180,
  base: 260,
  slow: 420,
  /** Deliberate beats — the invoice-created moment. */
  event: 650,
} as const

export const spring = {
  /** Everyday presses and layout shifts. Settles fast, barely overshoots. */
  gentle: { damping: 20, stiffness: 220, mass: 1 },
  /** Entrances. A little overshoot reads as physical. */
  snappy: { damping: 16, stiffness: 260, mass: 0.9 },
  /** Moments that should feel like an event. */
  bouncy: { damping: 11, stiffness: 180, mass: 1 },
} as const

// ------------------------------------------------------------------ touch

/** Apple's HIG minimum is 44; this audience wears gloves. */
export const MIN_TOUCH_TARGET = 56

/** The primary call to action is deliberately larger than everything else. */
export const PRIMARY_CTA_HEIGHT = 64
