import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Card } from './Card'
import { useTheme } from './ThemeProvider'
import { PressableScale } from './motion'
import { fontFamily, fontSize, MIN_TOUCH_TARGET, spacing } from './tokens'

/**
 * A block of content with its heading above it.
 *
 * Putting the heading outside rather than inside is what lets a screen read as
 * a stack of distinct things instead of one long form. Optional sections
 * collapse to a single row so the default view stays short — the job screen is
 * one long scroll, not a wizard, but it must not look intimidating on open
 * (docs/PRD.md §5).
 *
 * **`bare` is now the default.** This component used to wrap every section in
 * a card, which is where most of the app's sameness came from: a two-field
 * group and an entire invoice preview arrived with identical weight, so no
 * screen had a hierarchy. A card is now opt-in, for content that genuinely
 * needs to read as one object.
 */

type Props = {
  title: string
  children: ReactNode
  /** Collapsible sections start closed and show a summary until tapped. */
  collapsible?: boolean
  expanded?: boolean
  onToggle?: () => void
  summary?: string | null
  /**
   * Wraps the children in a card. Off by default — reach for it only when the
   * group is a single object rather than a list of related controls.
   */
  carded?: boolean
}

export function Section({
  title,
  children,
  collapsible = false,
  expanded = true,
  onToggle,
  summary,
  carded = false,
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
      {carded ? (
        <Card>
          <View style={styles.body}>{children}</View>
        </Card>
      ) : (
        <View style={styles.body}>{children}</View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  title: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 0.9,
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
