import type { ReactNode } from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from './ThemeProvider'
import { PressableScale } from './motion'
import { fontFamily, fontSize, MIN_TOUCH_TARGET, radius, spacing, tabularNumbers } from './tokens'

/**
 * A tappable list row. Used for jobs, customers, vehicles and history so they
 * share one hit area, one press state and one set of type sizes.
 */

type Props = {
  title: string
  subtitle?: string | null
  /** Right-hand value, e.g. an amount. */
  value?: string | null
  /** Small label under the value, e.g. Paid / Unpaid. */
  badge?: { label: string; tone: 'paid' | 'unpaid' | 'muted' } | null
  onPress?: () => void
  accessory?: ReactNode
  style?: StyleProp<ViewStyle>
}

export function Row({ title, subtitle, value, badge, onPress, accessory, style }: Props) {
  const { colors, elevation } = useTheme()

  const tone = {
    paid: colors.success,
    unpaid: colors.accentText,
    muted: colors.textMuted,
  }

  const content = (
    <>
      <View style={styles.main}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value || badge ? (
        <View style={styles.end}>
          {value ? (
            <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
          ) : null}
          {badge ? (
            <Text style={[styles.badge, { color: tone[badge.tone] }]}>{badge.label}</Text>
          ) : null}
        </View>
      ) : null}
      {accessory}
    </>
  )

  const surface = [styles.row, { backgroundColor: colors.surface }, elevation(1), style]

  if (!onPress) {
    return <View style={surface}>{content}</View>
  }

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[title, subtitle, value].filter(Boolean).join(', ')}
      style={surface}
    >
      {content}
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: MIN_TOUCH_TARGET + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderRadius: radius.lg,
  },
  main: { flex: 1, gap: 2 },
  title: { fontFamily: fontFamily.displayBold, fontSize: fontSize.bodyLarge },
  subtitle: { fontSize: fontSize.body },
  end: { alignItems: 'flex-end', gap: 2 },
  value: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.bodyLarge,
    ...tabularNumbers,
  },
  badge: { fontFamily: fontFamily.displaySemi, fontSize: fontSize.body },
})
