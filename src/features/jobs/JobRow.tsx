import { StyleSheet, Text, View } from 'react-native'
import type { JobListRow } from '@/db/repositories/jobRepo'
import { dueLabel } from '@/domain/due'
import { formatMoney } from '@/domain/money'
import { StatusBadge, statusOf } from '@/ui/StatusBadge'
import { VehiclePlateChip } from '@/ui/VehiclePlateChip'
import { VehicleVisual } from '@/ui/VehicleVisual'
import { useTheme } from '@/ui/ThemeProvider'
import { PressableScale } from '@/ui/motion'
import { fontFamily, fontSize, radius, spacing, tabularNumbers } from '@/ui/tokens'

/**
 * A job, as the app's central object.
 *
 * **The plate leads.** It sits top-left at the size a title would normally
 * take, because that is the order a mechanic actually recognises work in:
 * the registration, then the car, then whose it is. Leading with the
 * customer's name — as this did before — is how an accounting package thinks
 * about a job, not how a garage does.
 *
 * Two variants rather than a spectrum. `dashboard` is a standalone surface
 * with a vehicle thumbnail, used where a handful of jobs need presence.
 * `list` is a flat row for a group of many, where a thumbnail per row would
 * turn a scannable column into wallpaper.
 */

type Variant = 'dashboard' | 'list'

export function JobRow({
  job,
  currencyCode,
  variant = 'list',
  first = false,
  onPress,
  onLongPress,
}: {
  job: JobListRow
  currencyCode: string
  variant?: Variant
  /** Suppresses the divider on the first row of a group. */
  first?: boolean
  onPress: () => void
  onLongPress?: () => void
}) {
  const { colors, elevation } = useTheme()
  const status = statusOf(job.invoiceNumber, job.paidAt, job.dueAt)
  const vehicle = job.vehicleLabel
  const due = dueLabel(job.dueAt, job.paidAt)

  const amount =
    job.invoiceTotalMinor === null ? null : formatMoney(job.invoiceTotalMinor, currencyCode)

  const body = (
    <>
      <View style={styles.main}>
        <View style={styles.topLine}>
          <VehiclePlateChip plate={vehicle?.plate} size="sm" />
          {vehicle?.plate ? null : (
            // No plate on file: the customer's name has to carry identity, so
            // it takes the slot the chip would have had rather than leaving a
            // gap where every other row has its anchor.
            <Text numberOfLines={1} style={[styles.fallbackId, { color: colors.text }]}>
              {job.customerName ?? 'Unnamed job'}
            </Text>
          )}
        </View>

        {vehicle?.name ? (
          <Text numberOfLines={1} style={[styles.vehicle, { color: colors.text }]}>
            {vehicle.name}
          </Text>
        ) : null}

        {vehicle?.plate && job.customerName ? (
          <Text numberOfLines={1} style={[styles.customer, { color: colors.textMuted }]}>
            {job.customerName}
          </Text>
        ) : null}

        {job.workSummary ? (
          <Text numberOfLines={1} style={[styles.work, { color: colors.textMuted }]}>
            {job.workSummary}
          </Text>
        ) : null}

        <View style={styles.footer}>
          <StatusBadge status={status} tone="subtle" />
          {due ? (
            <Text numberOfLines={1} style={[styles.due, { color: colors.textMuted }]}>
              {due}
            </Text>
          ) : null}
          {amount ? (
            <Text style={[styles.amount, { color: colors.text }]}>{amount}</Text>
          ) : null}
        </View>
      </View>

      {variant === 'dashboard' ? (
        <VehicleVisual
          plate={vehicle?.plate}
          make={vehicle?.name}
          size="md"
          style={styles.visual}
        />
      ) : null}
    </>
  )

  const label = [
    vehicle?.plate,
    vehicle?.name,
    job.customerName,
    job.workSummary,
    amount,
    status,
    due,
  ]
    .filter(Boolean)
    .join(', ')

  if (variant === 'dashboard') {
    return (
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        onLongPress={onLongPress}
        scaleTo={0.985}
        style={[styles.card, { backgroundColor: colors.surface }, elevation(1)]}
      >
        {body}
      </PressableScale>
    )
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      scaleTo={1}
      style={[
        styles.row,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
      ]}
    >
      {body}
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md - 2,
  },
  main: { flex: 1, gap: 1 },
  topLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fallbackId: {
    flex: 1,
    fontFamily: fontFamily.displayBold,
    fontSize: fontSize.bodyLarge,
    letterSpacing: -0.2,
  },
  vehicle: {
    fontFamily: fontFamily.displayBold,
    fontSize: fontSize.bodyLarge,
    letterSpacing: -0.2,
    marginTop: 3,
    lineHeight: 23,
  },
  // Tight leading on the two supporting lines. They are read as a pair — who
  // and what — and generous spacing between them made a four-line row eat a
  // third of the screen, which cost the scanning the plate was meant to buy.
  customer: { fontSize: fontSize.body, lineHeight: 21 },
  work: { fontSize: fontSize.body, lineHeight: 21 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: 6 },
  due: { fontSize: fontSize.body, flexShrink: 1 },
  amount: {
    marginLeft: 'auto',
    fontFamily: fontFamily.display,
    fontSize: fontSize.bodyLarge,
    letterSpacing: -0.4,
    ...tabularNumbers,
  },
  visual: { marginTop: 2 },
})
