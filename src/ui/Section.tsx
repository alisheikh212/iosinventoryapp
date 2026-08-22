import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, fontWeight, MIN_TOUCH_TARGET, radius, spacing } from './theme'

/**
 * A block of the job screen. Optional sections collapse to a single row so the
 * default view stays short — the job screen is one long scroll, not a wizard,
 * but it must not look intimidating on open (docs/PRD.md §5).
 */

type Props = {
  title: string
  children: ReactNode
  /** Collapsible sections start closed and show a summary until tapped. */
  collapsible?: boolean
  expanded?: boolean
  onToggle?: () => void
  summary?: string | null
}

export function Section({
  title,
  children,
  collapsible = false,
  expanded = true,
  onToggle,
  summary,
}: Props) {
  if (collapsible && !expanded) {
    return (
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`Add ${title}`}
        style={({ pressed }) => [styles.collapsedRow, pressed && styles.pressed]}
      >
        <Text style={styles.collapsedLabel}>+ {title}</Text>
        {summary ? <Text style={styles.summary}>{summary}</Text> : null}
      </Pressable>
    )
  }

  return (
    <View style={styles.section}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.body}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
  title: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  body: {
    gap: spacing.md,
  },
  collapsedRow: {
    minHeight: MIN_TOUCH_TARGET,
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
  },
  pressed: {
    backgroundColor: colors.surface,
  },
  collapsedLabel: {
    fontSize: fontSize.bodyLarge,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  summary: {
    fontSize: fontSize.body,
    color: colors.textMuted,
  },
})
