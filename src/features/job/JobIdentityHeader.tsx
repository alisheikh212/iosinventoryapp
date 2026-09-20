import { StyleSheet, Text, View } from 'react-native'
import type { JobWithRelations } from '@/db/repositories/jobRepo'
import { StatusBadge, statusOf } from '@/ui/StatusBadge'
import { VehiclePlateChip } from '@/ui/VehiclePlateChip'
import { VehicleVisual } from '@/ui/VehicleVisual'
import { useTheme } from '@/ui/ThemeProvider'
import { fontFamily, fontSize, spacing, tabularNumbers } from '@/ui/tokens'

/**
 * What this job is about, above everything you can change about it.
 *
 * The job screen is both the detail view and the editor in this app, so it
 * opens on identity rather than on a form: plate, vehicle, customer, state,
 * and the running total. Previously it opened on a bare "Total" bar, which
 * told you the one thing you could already see at the bottom and nothing
 * about whose car you were looking at.
 *
 * **Not a full-bleed hero.** The reference uses a wide photograph, and this
 * app has none — a generic silhouette stretched across the top would be a
 * large picture of nothing. At thumbnail size the same outline reads as a
 * neat mark instead, and the plate carries the identity, which is what it is
 * for.
 *
 * Empty on a brand new job, deliberately. Until a vehicle or customer is
 * chosen there is nothing true to say, and a header of placeholders is worse
 * than starting with the form.
 */
export function JobIdentityHeader({
  detail,
  total,
}: {
  detail: JobWithRelations
  /** Pre-formatted, so the count-up animation stays with the screen. */
  total: string
}) {
  const { colors } = useTheme()
  const { vehicle, customer, job } = detail

  const plate = vehicle?.plate ?? null
  const name = [vehicle?.year, vehicle?.make, vehicle?.model].filter(Boolean).join(' ')
  const status = statusOf(job.status === 'finalised' ? 'issued' : null, null)

  const bare = !plate && !name && !customer
  if (bare) return null

  return (
    <View style={[styles.wrap, { backgroundColor: colors.surface }]}>
      <VehicleVisual plate={plate} make={vehicle?.make} model={vehicle?.model} size="md" />

      <View style={styles.identity}>
        {plate ? <VehiclePlateChip plate={plate} size="md" /> : null}
        {name ? (
          <Text numberOfLines={1} style={[styles.vehicle, { color: colors.text }]}>
            {name}
          </Text>
        ) : null}
        {customer?.name ? (
          <Text numberOfLines={1} style={[styles.customer, { color: colors.textMuted }]}>
            {customer.name}
          </Text>
        ) : null}
      </View>

      <View style={styles.end}>
        <Text style={[styles.totalLabel, { color: colors.textMuted }]}>Total</Text>
        <Text style={[styles.total, { color: colors.text }]} numberOfLines={1}>
          {total}
        </Text>
        <StatusBadge status={status} tone="subtle" size="sm" />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  identity: { flex: 1, gap: 4, paddingTop: 2 },
  vehicle: {
    fontFamily: fontFamily.displayBold,
    fontSize: fontSize.bodyLarge,
    letterSpacing: -0.2,
  },
  customer: { fontSize: fontSize.body },
  end: { alignItems: 'flex-end', gap: 3 },
  totalLabel: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.micro,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  total: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.title,
    letterSpacing: -0.6,
    ...tabularNumbers,
  },
})
