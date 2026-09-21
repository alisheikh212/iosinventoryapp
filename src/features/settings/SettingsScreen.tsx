import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useTheme } from '@/ui/ThemeProvider'
import { fontFamily, fontSize, spacing } from '@/ui/tokens'

/**
 * The shell every settings sub-screen sits in.
 *
 * One place for the canvas, the padding and the rhythm between sections, so
 * five screens cannot drift apart by four points each. It also owns the
 * "no business yet" message, which every sub-screen needs and none of them
 * should phrase differently.
 */
export function SettingsScreen({
  children,
  ready = true,
}: {
  children: ReactNode
  /** False until the business row exists, i.e. before the first invoice. */
  ready?: boolean
}) {
  const { colors } = useTheme()

  if (!ready) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.canvas }]}>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>Nothing to set up yet</Text>
        <Text style={[styles.emptyBody, { color: colors.textMuted }]}>
          You will be asked for your business details the first time you create an invoice.
          These settings appear once you have.
        </Text>
      </View>
    )
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.canvas }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: spacing.huge, gap: spacing.section },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  emptyTitle: { fontFamily: fontFamily.display, fontSize: fontSize.title, textAlign: 'center' },
  emptyBody: { fontSize: fontSize.body, lineHeight: 24, textAlign: 'center' },
})
