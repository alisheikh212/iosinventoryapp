import { StyleSheet, Text, View } from 'react-native'
import type { JobListRow } from '@/db/repositories/jobRepo'
import { statusOf, type Status } from '@/ui/StatusBadge'
import { useTheme } from '@/ui/ThemeProvider'
import type { Palette } from '@/ui/tokens'
import { fontFamily, fontSize, radius, spacing, tabularNumbers } from '@/ui/tokens'

/**
 * The three counts worth knowing before anything else.
 *
 * Deliberately these three and not a workshop pipeline. A garage dashboard
 * would love "in progress" and "awaiting parts", but no field in this app
 * sets either, and a tile showing a number that is always zero is worse than
 * no tile. These are each derived from data that exists: work not yet
 * invoiced, invoices owed, invoices late.
 *
 * Counts rather than money, because the money already has the hero figure
 * above. Repeating it smaller would be two answers to the same question.
 */

type Tile = { key: Status; label: string; ink: keyof Palette }

const TILES: Tile[] = [
  { key: 'draft', label: 'Drafts', ink: 'info' },
  { key: 'unpaid', label: 'Unpaid', ink: 'accentText' },
  { key: 'overdue', label: 'Overdue', ink: 'danger' },
]

export function JobPulse({ jobs }: { jobs: JobListRow[] }) {
  const { colors } = useTheme()

  const counts = jobs.reduce<Record<Status, number>>(
    (total, row) => {
      const status = statusOf(row.invoiceNumber, row.paidAt, row.dueAt)
      total[status] += 1
      return total
    },
    { draft: 0, unpaid: 0, paid: 0, overdue: 0 },
  )

  return (
    <View style={styles.row} accessibilityRole="summary">
      {TILES.map((tile) => (
        <View
          key={tile.key}
          accessibilityLabel={`${counts[tile.key]} ${tile.label}`}
          style={[styles.tile, { backgroundColor: colors.surface }]}
        >
          <Text style={[styles.count, { color: colors[tile.ink] as string }]}>
            {counts[tile.key]}
          </Text>
          <Text numberOfLines={1} style={[styles.label, { color: colors.textMuted }]}>
            {tile.label}
          </Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  // Compact on purpose: these are a glance, not a section. Given room to
  // breathe they started competing with the hero figure above them, which is
  // the one number the screen exists to show.
  tile: {
    flex: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  count: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.title,
    letterSpacing: -0.6,
    lineHeight: 27,
    ...tabularNumbers,
  },
  label: { fontSize: fontSize.body, lineHeight: 21 },
})
