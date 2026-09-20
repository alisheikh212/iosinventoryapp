import { StyleSheet, Text, View } from 'react-native'
import { useTheme } from './ThemeProvider'
import { PressableScale } from './motion'
import { fontFamily, fontSize, spacing } from './tokens'

/**
 * A section heading, with an action when the section has one.
 *
 * Exists so "Recent activity · See all" is one component rather than a
 * flex row reinvented on each screen with slightly different tracking. The
 * action is text, not a button: it is a way out of a section, not a decision.
 */
export function AppSectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string
  subtitle?: string | null
  actionLabel?: string
  onAction?: () => void
}) {
  const { colors } = useTheme()

  return (
    <View style={styles.wrap}>
      <View style={styles.text}>
        <Text style={[styles.title, { color: colors.textMuted }]}>{title}</Text>
        {subtitle ? (
          <Text numberOfLines={1} style={[styles.subtitle, { color: colors.textMuted }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {actionLabel && onAction ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${actionLabel}, ${title}`}
          onPress={onAction}
          scaleTo={0.97}
          style={styles.action}
        >
          <Text style={[styles.actionLabel, { color: colors.accentText }]}>{actionLabel}</Text>
        </PressableScale>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  text: { flex: 1, gap: 1 },
  title: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  subtitle: { fontSize: fontSize.body },
  action: { minHeight: 44, justifyContent: 'center', paddingLeft: spacing.md },
  actionLabel: { fontFamily: fontFamily.displaySemi, fontSize: fontSize.body },
})
