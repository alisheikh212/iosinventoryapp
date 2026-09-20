import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from './ThemeProvider'
import type { Palette } from './tokens'
import { fontFamily, fontSize, tabularNumbers } from './tokens'

/**
 * A figure and what it means.
 *
 * Deliberately not a card. A KPI in a box competes with every other box on
 * the screen, and a row of four boxes reads as a dashboard template rather
 * than as numbers worth looking at. The weight comes from the type and from
 * the space around it; a divider between blocks does the grouping a border
 * used to.
 */

export type KPITone = 'neutral' | 'success' | 'warning' | 'danger'

const INK: Record<KPITone, keyof Palette> = {
  neutral: 'text',
  success: 'success',
  warning: 'accentText',
  danger: 'danger',
}

export function KPIBlock({
  label,
  value,
  detail,
  tone = 'neutral',
  size = 'md',
  style,
}: {
  label: string
  value: string
  /** A second line under the value — a delta, a count, a period. */
  detail?: string | null
  tone?: KPITone
  size?: 'sm' | 'md' | 'lg'
  style?: StyleProp<ViewStyle>
}) {
  const { colors } = useTheme()

  const valueSize =
    size === 'lg' ? fontSize.hero : size === 'md' ? fontSize.heading : fontSize.title

  return (
    <View style={[styles.wrap, style]} accessibilityLabel={`${label}: ${value}`}>
      <Text numberOfLines={1} style={[styles.label, { color: colors.textMuted }]}>
        {label}
      </Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit={size === 'lg'}
        style={[
          styles.value,
          { color: colors[INK[tone]] as string, fontSize: valueSize },
          size === 'lg' && styles.hero,
        ]}
      >
        {value}
      </Text>
      {detail ? (
        <Text numberOfLines={1} style={[styles.detail, { color: colors.textMuted }]}>
          {detail}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 2 },
  label: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  value: {
    fontFamily: fontFamily.display,
    letterSpacing: -0.6,
    ...tabularNumbers,
  },
  hero: { fontFamily: fontFamily.displayBlack, letterSpacing: -1.1 },
  detail: { fontSize: fontSize.body, marginTop: 1 },
})
