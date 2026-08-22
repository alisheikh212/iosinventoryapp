/**
 * Compatibility shim for the pre-redesign token names.
 *
 * The design system now lives in `tokens.ts`, and colour comes from
 * `useTheme()` so it can follow the phone's light/dark setting. Screens that
 * have not been migrated yet still import `colors` from here and get the light
 * palette, which keeps them compiling and looking correct on a light phone
 * while the migration runs screen by screen.
 *
 * Anything still importing `colors` from this file is a screen that has not
 * been done yet — the import is the migration checklist.
 */
export {
  fontFamily,
  fontSize,
  fontWeight,
  MIN_TOUCH_TARGET,
  PRIMARY_CTA_HEIGHT,
  radius,
  spacing,
  tabularNumbers,
  duration,
  spring,
} from './tokens'

export { lightPalette as colors } from './tokens'
export type { Palette } from './tokens'
