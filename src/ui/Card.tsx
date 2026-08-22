import type { ReactNode } from 'react'
import { StyleSheet, View, type ViewStyle } from 'react-native'
import { useTheme } from './ThemeProvider'
import { radius, spacing } from './tokens'

/**
 * The base surface: a white card floating on the tinted canvas.
 *
 * This is what the old design was missing. Everything used to sit flat on white
 * separated by hairlines, which is why the app read as a form rather than a
 * product — a hairline says "this row ended", a card says "this is a thing".
 *
 * Elevation carries the separation, so borders are off by default. On dark, a
 * shadow alone is not enough to lift a surface off a near-black canvas, so a
 * faint border comes back to define the edge.
 */

type Props = {
  children: ReactNode
  /** 1 rests on the canvas, 2 lifts, 3 is for anything overlaying content. */
  level?: 0 | 1 | 2 | 3
  /** Quiet variant for a card sitting inside another card. */
  sunken?: boolean
  tone?: 'surface' | 'accent' | 'success' | 'danger'
  padded?: boolean
  style?: ViewStyle
}

export function Card({
  children,
  level = 1,
  sunken = false,
  tone = 'surface',
  padded = true,
  style,
}: Props) {
  const { colors, isDark, elevation } = useTheme()

  const background = {
    surface: sunken ? colors.surfaceSunken : colors.surface,
    accent: colors.accentSoft,
    success: colors.successSoft,
    danger: colors.dangerSoft,
  }[tone]

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: background },
        padded && styles.padded,
        // Sunken cards are already inside an elevated surface; stacking another
        // shadow on them muddies both.
        !sunken && elevation(level),
        isDark && { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
        style,
      ]}
    >
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, overflow: 'hidden' },
  padded: { padding: spacing.xl },
})
