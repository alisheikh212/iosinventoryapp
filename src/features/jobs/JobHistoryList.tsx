import { useRouter } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import type { JobListRow } from '@/db/repositories/jobRepo'
import type { VehicleLabel } from '@/db/repositories/vehicleRepo'
import { formatMoney } from '@/domain/money'
import { useTheme } from '@/ui/ThemeProvider'
import { Entrance } from '@/ui/motion'
import { fontSize, spacing } from '@/ui/tokens'
import { JobCard } from './JobCard'

/**
 * Job history, shared by Home, customer detail and vehicle service history.
 *
 * The heading changes by context so the row never repeats what the screen
 * already says — on a vehicle's own page the useful headline is the work that
 * was done, not the vehicle's name again.
 */

type TitleMode = 'customer' | 'vehicle' | 'work'

export function JobHistoryList({
  jobs,
  currencyCode,
  emptyMessage,
  titleMode = 'customer',
}: {
  jobs: JobListRow[]
  currencyCode: string
  emptyMessage: string
  titleMode?: TitleMode
}) {
  const router = useRouter()
  const { colors } = useTheme()

  if (jobs.length === 0) {
    return <Text style={[styles.empty, { color: colors.textMuted }]}>{emptyMessage}</Text>
  }

  return (
    <View style={styles.list}>
      {jobs.map((row, index) => (
        <Entrance key={row.job.id} index={index}>
          <JobCard
            title={titleFor(row, titleMode)}
            subtitle={subtitleFor(row, titleMode)}
            vehicle={vehicleFor(row, titleMode)}
            amount={
              row.invoiceTotalMinor === null
                ? '—'
                : formatMoney(row.invoiceTotalMinor, currencyCode)
            }
            state={
              row.invoiceNumber === null ? 'draft' : row.paidAt ? 'paid' : 'unpaid'
            }
            onPress={() =>
              router.push(
                row.job.status === 'finalised'
                  ? { pathname: '/invoice/[jobId]', params: { jobId: row.job.id } }
                  : { pathname: '/job/[id]', params: { id: row.job.id } },
              )
            }
          />
        </Entrance>
      ))}
    </View>
  )
}

function titleFor(row: JobListRow, mode: TitleMode): string {
  if (mode === 'work') {
    return row.workSummary ?? 'No work recorded'
  }
  if (mode === 'vehicle') {
    return row.vehicleDescription ?? row.customerName ?? 'Job'
  }
  return row.customerName ?? 'Unnamed job'
}

function subtitleFor(row: JobListRow, mode: TitleMode): string {
  const date = formatDate(row.job.occurredAt)
  if (mode === 'work') return date
  return [date, row.workSummary].filter(Boolean).join(' — ')
}

/**
 * The vehicle, shown on its own line beneath the rest.
 *
 * Omitted where the screen has already said it — a vehicle's own service
 * history would otherwise repeat the same car on every row.
 */
function vehicleFor(row: JobListRow, mode: TitleMode): VehicleLabel | null {
  return mode === 'vehicle' ? null : row.vehicleLabel
}

/**
 * Drops the year for jobs in the current one.
 *
 * On a list row the year is almost always noise — every job is from this year —
 * and it costs the width that the work description needs to stay readable.
 */
export function formatDate(iso: string): string {
  const date = new Date(iso)
  const sameYear = date.getFullYear() === new Date().getFullYear()

  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(date)
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  empty: { fontSize: fontSize.body, lineHeight: 24 },
})
