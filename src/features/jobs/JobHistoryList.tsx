import { useRouter } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import type { JobListRow } from '@/db/repositories/jobRepo'
import { formatMoney } from '@/domain/money'
import { Row } from '@/ui/Row'
import { colors, fontSize, spacing } from '@/ui/theme'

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

  if (jobs.length === 0) {
    return <Text style={styles.empty}>{emptyMessage}</Text>
  }

  return (
    <View style={styles.list}>
      {jobs.map((row) => (
        <Row
          key={row.job.id}
          title={titleFor(row, titleMode)}
          subtitle={subtitleFor(row, titleMode)}
          value={
            row.invoiceTotalMinor === null
              ? 'Draft'
              : formatMoney(row.invoiceTotalMinor, currencyCode)
          }
          badge={
            row.invoiceNumber
              ? { label: row.paidAt ? 'Paid' : 'Unpaid', tone: row.paidAt ? 'paid' : 'unpaid' }
              : null
          }
          onPress={() =>
            router.push(
              row.job.status === 'finalised'
                ? { pathname: '/invoice/[jobId]', params: { jobId: row.job.id } }
                : { pathname: '/job/[id]', params: { id: row.job.id } },
            )
          }
        />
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

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  empty: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 24 },
})
