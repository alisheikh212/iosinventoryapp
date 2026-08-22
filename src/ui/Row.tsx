import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { colors, fontSize, fontWeight, MIN_TOUCH_TARGET, radius, spacing } from './theme'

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
  style?: ViewStyle
}

export function Row({ title, subtitle, value, badge, onPress, accessory, style }: Props) {
  const content = (
    <>
      <View style={styles.main}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value || badge ? (
        <View style={styles.end}>
          {value ? <Text style={styles.value}>{value}</Text> : null}
          {badge ? <Text style={[styles.badge, toneStyles[badge.tone]]}>{badge.label}</Text> : null}
        </View>
      ) : null}
      {accessory}
    </>
  )

  if (!onPress) {
    return <View style={[styles.row, style]}>{content}</View>
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[title, subtitle, value].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, style]}
    >
      {content}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: MIN_TOUCH_TARGET + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  pressed: { backgroundColor: colors.surface },
  main: { flex: 1, gap: 2 },
  title: { fontSize: fontSize.bodyLarge, fontWeight: fontWeight.semibold, color: colors.text },
  subtitle: { fontSize: fontSize.body, color: colors.textMuted },
  end: { alignItems: 'flex-end', gap: 2 },
  value: { fontSize: fontSize.bodyLarge, fontWeight: fontWeight.bold, color: colors.text },
  badge: { fontSize: fontSize.body, fontWeight: fontWeight.semibold },
})

const toneStyles = StyleSheet.create({
  paid: { color: colors.success },
  unpaid: { color: colors.warning },
  muted: { color: colors.textMuted },
})
