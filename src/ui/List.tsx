import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from './ThemeProvider'
import { fontFamily, fontSize, radius, spacing } from './tokens'

/**
 * Grouped lists, in the iOS sense.
 *
 * This exists to break the app's card habit. Every list used to be a stack of
 * individually elevated rows, which gave a customer's name the same visual
 * weight as an entire earnings chart and made every screen read at one pitch.
 * A group is one surface; the rows inside it are divided by hairlines and
 * carry no shadow of their own.
 *
 * Two rules keep it honest:
 *
 *   - **Separators are inset past the text, not full-bleed.** A full-width
 *     rule cuts the group into slices; an inset one reads as a division inside
 *     a single thing, which is what it is.
 *   - **The group owns the corners, the row owns the touch.** Rows stay
 *     rectangular and the group clips them, so a press highlight reaches the
 *     rounded edge instead of leaving a pale corner behind it.
 */

export function ListGroup({
  children,
  title,
  footer,
  style,
}: {
  children: ReactNode
  /** Sits above the group, in the canvas, not inside the surface. */
  title?: string
  footer?: string
  style?: StyleProp<ViewStyle>
}) {
  const { colors } = useTheme()

  return (
    <View style={[styles.wrap, style]}>
      {title ? (
        <Text style={[styles.groupTitle, { color: colors.textMuted }]}>{title}</Text>
      ) : null}
      <View style={[styles.group, { backgroundColor: colors.surface }]}>{children}</View>
      {footer ? (
        <Text style={[styles.groupFooter, { color: colors.textMuted }]}>{footer}</Text>
      ) : null}
    </View>
  )
}

export function ListRow({
  title,
  subtitle,
  detail,
  leading,
  trailing,
  onPress,
  onLongPress,
  first = false,
  destructive = false,
  accessibilityLabel,
}: {
  title: string
  subtitle?: ReactNode
  /** Right-aligned value or status. */
  detail?: ReactNode
  leading?: ReactNode
  /** Replaces the chevron. Pass null to show nothing. */
  trailing?: ReactNode | null
  onPress?: () => void
  onLongPress?: () => void
  /** Suppresses the separator on the first row of a group. */
  first?: boolean
  destructive?: boolean
  accessibilityLabel?: string
}) {
  const { colors } = useTheme()
  const showChevron = trailing === undefined && onPress !== undefined

  // The press highlight spans the full width while the separator is inset, so
  // the outer view owns the background and the inner one owns the rule.
  const body = (pressed: boolean) => (
    <View style={[styles.outer, pressed && { backgroundColor: colors.fill }]}>
      <View
        style={[
          styles.row,
          !first && {
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: colors.separator,
          },
        ]}
      >
        {leading ? <View style={styles.leading}>{leading}</View> : null}

        <View style={styles.main}>
        <Text
          numberOfLines={1}
          style={[styles.title, { color: destructive ? colors.danger : colors.text }]}
        >
          {title}
        </Text>
          {typeof subtitle === 'string' ? (
            <Text numberOfLines={1} style={[styles.subtitle, { color: colors.textMuted }]}>
              {subtitle}
            </Text>
          ) : (
            subtitle
          )}
        </View>

        {detail ? <View style={styles.detail}>{detail}</View> : null}
        {showChevron ? (
          <Ionicons name="chevron-forward" size={17} color={colors.borderStrong} />
        ) : (
          (trailing ?? null)
        )}
      </View>
    </View>
  )

  if (!onPress && !onLongPress) return body(false)

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      onLongPress={onLongPress}
      // A flat highlight rather than a scale: rows inside one surface must not
      // move independently of the surface that contains them.
      style={({ pressed }) => (pressed ? styles.pressed : undefined)}
    >
      {({ pressed }) => body(pressed)}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  groupTitle: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    paddingHorizontal: spacing.xs,
  },
  groupFooter: {
    fontSize: fontSize.body,
    lineHeight: 23,
    paddingHorizontal: spacing.xs,
  },
  group: { borderRadius: radius.lg, overflow: 'hidden' },

  // Left padding lives on the outer view so the inset separator can begin
  // where the text begins. A full-bleed rule slices the group into boxes,
  // which is the look this component exists to get away from.
  outer: { paddingLeft: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
    paddingRight: spacing.lg,
    paddingVertical: spacing.md,
  },
  pressed: { opacity: 1 },
  // minWidth rather than width, so the icon tiles that settings and
  // notifications use stay in a tidy column while a larger element — a
  // vehicle thumbnail — can size to itself instead of being clipped.
  leading: { minWidth: 34, alignItems: 'center' },
  main: { flex: 1, gap: 2 },
  title: { fontFamily: fontFamily.displayBold, fontSize: fontSize.bodyLarge, letterSpacing: -0.2 },
  subtitle: { fontSize: fontSize.body, lineHeight: 22 },
  detail: { alignItems: 'flex-end', gap: 2 },
})
