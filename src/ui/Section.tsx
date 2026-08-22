import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Card } from './Card'
import { useTheme } from './ThemeProvider'
import { PressableScale } from './motion'
import { fontFamily, fontSize, MIN_TOUCH_TARGET, spacing } from './tokens'

/**
 * A block of content, rendered as a card with its heading above it.
 *
 * Putting the heading outside the card rather than inside is what lets a screen
 * read as a stack of distinct things instead of one long form. Optional
 * sections collapse to a single row so the default view stays short — the job
 * screen is one long scroll, not a wizard, but it must not look intimidating on
 * open (docs/PRD.md §5).
 */

type Props = {
  title: string
  children: ReactNode
  /** Collapsible sections start closed and show a summary until tapped. */
  collapsible?: boolean
  expanded?: boolean
  onToggle?: () => void
  summary?: string | null
  /** Renders the children bare, for sections that supply their own surfaces. */
  bare?: boolean
}

export function Section({
  title,
  children,
  collapsible = false,
  expanded = true,
  onToggle,
  summary,
  bare = false,
}: Props) {
  const { colors } = useTheme()

  if (collapsible && !expanded) {
    return (
      <PressableScale
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`Add ${title}`}
        style={[styles.collapsed, { backgroundColor: colors.surface }]}
      >
        <View style={[styles.plus, { backgroundColor: colors.accentSoft }]}>
          <Ionicons name="add" size={20} color={colors.accentText} />
        </View>
        <Text style={[styles.collapsedLabel, { color: colors.text }]}>{title}</Text>
        {summary ? (
          <Text style={[styles.summary, { color: colors.textMuted }]} numberOfLines={1}>
            {summary}
          </Text>
        ) : null}
      </PressableScale>
    )
  }

  return (
    <View style={styles.section}>
      <Text style={[styles.title, { color: colors.textMuted }]}>{title}</Text>
      {bare ? (
        <View style={styles.body}>{children}</View>
      ) : (
        <Card>
          <View style={styles.body}>{children}</View>
        </Card>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  title: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    paddingLeft: spacing.xs,
  },
  body: { gap: spacing.lg },

  collapsed: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: 22,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  plus: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collapsedLabel: {
    flex: 1,
    fontFamily: fontFamily.displayBold,
    fontSize: fontSize.bodyLarge,
  },
  summary: { fontSize: fontSize.body, maxWidth: '45%', textAlign: 'right' },
})
