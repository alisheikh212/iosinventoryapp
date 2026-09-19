import { useRouter } from 'expo-router'
import { ActionSheetIOS, Platform, StyleSheet, Text, View } from 'react-native'
import type { JobListRow } from '@/db/repositories/jobRepo'
import { setInvoicePaid } from '@/db/repositories/invoiceRepo'
import { formatMoney } from '@/domain/money'
import { ListGroup, ListRow } from '@/ui/List'
import { StatusText, statusOf } from '@/ui/Status'
import { SwipeRow } from '@/ui/SwipeRow'
import { useTheme } from '@/ui/ThemeProvider'
import * as haptics from '@/ui/haptics'
import { fontFamily, fontSize, spacing, tabularNumbers } from '@/ui/tokens'
import { VehicleLine } from './VehicleLine'

/**
 * Job history, shared by Home, customer detail and vehicle service history.
 *
 * One surface with hairline-divided rows, rather than a card per job. The old
 * layout gave every job its own shadow, which meant a list of twelve read as
 * twelve competing objects and a screen of them had no hierarchy at all — the
 * card was doing the job a separator does, at ten times the visual cost.
 *
 * The heading changes by context so the row never repeats what the screen
 * already says: on a vehicle's own page the useful headline is the work that
 * was done, not the vehicle's name again.
 *
 * Rows are actionable three ways, which is the iOS convention and also the
 * honest one — the same list is used to read, to chase and to correct:
 * tap opens it, swipe settles an unpaid invoice, and a long press offers the
 * rest without cluttering the row with buttons.
 */

type TitleMode = 'customer' | 'vehicle' | 'work'

export function JobHistoryList({
  jobs,
  currencyCode,
  emptyMessage,
  titleMode = 'customer',
  onChanged,
}: {
  jobs: JobListRow[]
  currencyCode: string
  emptyMessage: string
  titleMode?: TitleMode
  /** Called after a swipe or menu action changes data, so the screen reloads. */
  onChanged?: () => void
}) {
  const router = useRouter()
  const { colors } = useTheme()

  if (jobs.length === 0) {
    return <Text style={[styles.empty, { color: colors.textMuted }]}>{emptyMessage}</Text>
  }

  const open = (row: JobListRow) =>
    router.push(
      row.job.status === 'finalised'
        ? { pathname: '/invoice/[jobId]', params: { jobId: row.job.id } }
        : { pathname: '/job/[id]', params: { id: row.job.id } },
    )

  const togglePaid = (row: JobListRow) => {
    if (!row.invoiceId) return
    setInvoicePaid(row.invoiceId, row.paidAt === null)
    haptics.committed()
    onChanged?.()
  }

  const showMenu = (row: JobListRow) => {
    // ActionSheetIOS rather than a bespoke sheet: it inherits the system's
    // blur, dismiss behaviour, Dynamic Type and VoiceOver ordering for free,
    // and a hand-rolled one gets all four subtly wrong.
    if (Platform.OS !== 'ios' || !row.invoiceId) return

    const paid = row.paidAt !== null
    const options = ['Cancel', 'Open', paid ? 'Mark as unpaid' : 'Mark as paid']
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options,
        cancelButtonIndex: 0,
        title: row.customerName ?? 'Job',
        message: row.invoiceNumber ?? undefined,
      },
      (index) => {
        if (index === 1) open(row)
        if (index === 2) togglePaid(row)
      },
    )
  }

  return (
    <ListGroup>
      {jobs.map((row, index) => {
        const status = statusOf(row.invoiceNumber, row.paidAt)
        const settle = status === 'unpaid' || status === 'paid'

        return (
          <SwipeRow
            key={row.job.id}
            enabled={settle}
            right={
              settle
                ? {
                    label: row.paidAt ? 'Unpay' : 'Mark paid',
                    icon: row.paidAt ? 'arrow-undo' : 'checkmark-circle',
                    background: row.paidAt ? colors.borderStrong : colors.success,
                    onAct: () => togglePaid(row),
                  }
                : null
            }
          >
            <ListRow
              first={index === 0}
              title={titleFor(row, titleMode)}
              accessibilityLabel={[
                titleFor(row, titleMode),
                subtitleFor(row, titleMode),
                row.invoiceTotalMinor === null
                  ? undefined
                  : formatMoney(row.invoiceTotalMinor, currencyCode),
                status,
              ]
                .filter(Boolean)
                .join(', ')}
              onPress={() => open(row)}
              onLongPress={() => showMenu(row)}
              trailing={null}
              subtitle={
                <View style={styles.lines}>
                  {titleMode === 'vehicle' ? null : (
                    <VehicleLine {...(row.vehicleLabel ?? { name: null, plate: null })} />
                  )}
                  <Text numberOfLines={1} style={[styles.meta, { color: colors.textMuted }]}>
                    {subtitleFor(row, titleMode)}
                  </Text>
                </View>
              }
              detail={
                <>
                  <Text style={[styles.amount, { color: colors.text }]}>
                    {row.invoiceTotalMinor === null
                      ? '—'
                      : formatMoney(row.invoiceTotalMinor, currencyCode)}
                  </Text>
                  <StatusText status={status} />
                </>
              }
            />
          </SwipeRow>
        )
      })}
    </ListGroup>
  )
}

function titleFor(row: JobListRow, mode: TitleMode): string {
  if (mode === 'work') return row.workSummary ?? 'No work recorded'
  if (mode === 'vehicle') return row.vehicleLabel?.name ?? row.customerName ?? 'Job'
  return row.customerName ?? 'Unnamed job'
}

function subtitleFor(row: JobListRow, mode: TitleMode): string {
  const date = formatDate(row.job.occurredAt)
  if (mode === 'work') return date
  return [date, row.workSummary].filter(Boolean).join(' · ')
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
  empty: { fontSize: fontSize.body, lineHeight: 24, paddingHorizontal: spacing.xs },
  lines: { gap: 1 },
  meta: { fontSize: fontSize.body, lineHeight: 22 },
  amount: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.bodyLarge,
    letterSpacing: -0.4,
    ...tabularNumbers,
  },
})
