import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { ActionSheetIOS, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getBusiness } from '@/db/repositories/businessRepo'
import {
  ledger,
  outstandingInvoices,
  revenueByPeriod,
  totalsBetween,
  type EarningsTotals,
  type LedgerEntry,
  type OutstandingInvoice,
  type OutstandingSort,
} from '@/db/repositories/earningsRepo'
import {
  bucketEnd,
  bucketStart,
  spanLabel,
  stepBack,
  type Granularity,
  type RevenueBucket,
} from '@/domain/earnings'
import { formatMoney } from '@/domain/money'
import { RevenueChart } from '@/features/earnings/RevenueChart'
import { vehicleLabelText } from '@/db/repositories/vehicleRepo'
import { VehicleLine } from '@/features/jobs/VehicleLine'
import { setInvoicePaid } from '@/db/repositories/invoiceRepo'
import { Card } from '@/ui/Card'
import { ListGroup, ListRow } from '@/ui/List'
import { StatusBadge, statusOf } from '@/ui/StatusBadge'
import { dueLabel, isOverdue } from '@/domain/due'
import { SwipeRow } from '@/ui/SwipeRow'
import * as haptics from '@/ui/haptics'
import { Segmented } from '@/ui/Segmented'
import { useTheme } from '@/ui/ThemeProvider'
import { useTabBarInset } from '@/ui/useTabBarInset'
import { Entrance, PressableScale, useCountUp } from '@/ui/motion'
import { fontFamily, fontSize, radius, spacing, tabularNumbers } from '@/ui/tokens'

/**
 * Earnings.
 *
 * Three questions, in the order a self-employed tradesperson asks them: am I
 * busier than I was, who still owes me, and what exactly did I bill. Anything
 * that does not answer one of those is not on this screen — there is no
 * "best customers" panel, because it needs months of data before it says
 * anything true, and a panel that lies for the first quarter is worse than one
 * that does not exist.
 */

const PERIODS: Record<Granularity, number> = { week: 8, month: 6 }

const SORT_LABELS: Record<OutstandingSort, string> = {
  due: 'Due soonest',
  dueLast: 'Due latest',
  oldest: 'Oldest first',
  newest: 'Newest first',
  highest: 'Largest first',
  lowest: 'Smallest first',
}

/**
 * Due-date orders lead, because chasing by deadline is the point of the list.
 * They are only offered once some invoice actually has a due date — with no
 * payment terms set they would every one of them be a no-op, and a menu of
 * options that do nothing teaches people to stop opening the menu.
 */
const SORT_ORDER: OutstandingSort[] = ['due', 'dueLast', 'oldest', 'newest', 'highest', 'lowest']

/** The system sheet, so it inherits dismissal, Dynamic Type and VoiceOver. */
function chooseSort(
  current: OutstandingSort,
  onPick: (next: OutstandingSort) => void,
  anyDueDates: boolean,
): void {
  if (Platform.OS !== 'ios') return

  const offered = anyDueDates ? SORT_ORDER : SORT_ORDER.filter((key) => !key.startsWith('due'))
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title: 'Sort unpaid invoices',
      options: ['Cancel', ...offered.map((key) => SORT_LABELS[key])],
      cancelButtonIndex: 0,
    },
    (index: number) => {
      if (index === 0) return
      const next = offered[index - 1]
      if (!next || next === current) return
      haptics.selection()
      onPick(next)
    },
  )
}

const PERIOD_OPTIONS = [
  { value: 'week', label: 'Weekly' },
  { value: 'month', label: 'Monthly' },
] as const satisfies readonly { value: Granularity; label: string }[]

export default function EarningsScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const tabInset = useTabBarInset()

  const [granularity, setGranularity] = useState<Granularity>('month')
  // Which bar the screen is scoped to. Null means the whole window.
  const [focused, setFocused] = useState<number | null>(null)
  const [owedSort, setOwedSort] = useState<OutstandingSort>('oldest')
  const [buckets, setBuckets] = useState<RevenueBucket[]>([])
  const [owed, setOwed] = useState<OutstandingInvoice[]>([])
  const [entries, setEntries] = useState<LedgerEntry[]>([])
  const [totals, setTotals] = useState<EarningsTotals | null>(null)
  const [currency, setCurrency] = useState('GBP')

  useFocusEffect(
    useCallback(() => {
      const now = new Date()
      const periods = PERIODS[granularity]
      const all = revenueByPeriod(granularity, periods, now)

      // Focusing a bar narrows the window to that one period, so the stats,
      // the ledger and the chart's own readout always describe the same set of
      // invoices. Two figures on one screen counting different things is the
      // failure mode this screen exists to avoid.
      const focusedStart = focused === null ? null : (all[focused]?.start ?? null)
      const from =
        focusedStart ?? stepBack(bucketStart(now, granularity), granularity, periods - 1)
      const to =
        focusedStart === null
          ? bucketEnd(now, granularity)
          : stepBack(focusedStart, granularity, -1)

      setBuckets(all)
      setOwed(outstandingInvoices(now, owedSort))
      setEntries(ledger(from, to))
      setTotals(totalsBetween(from, to))

      const business = getBusiness()
      if (business) setCurrency(business.currencyCode)
    }, [granularity, focused, owedSort]),
  )

  const focusedBucket = focused === null ? null : (buckets[focused] ?? null)
  // Both stat cards read from the same windowed totals. They used to disagree —
  // "paid" narrowed to the selected month while "still owed" kept showing the
  // all-time figure, so the two numbers sitting side by side were counting
  // different sets of invoices. The all-time total still has a home: the
  // Outstanding headline on the Jobs screen, and the list below.
  const shownOwed = useCountUp(totals?.outstandingMinor ?? 0)
  const shownPaid = useCountUp(totals?.paidMinor ?? 0)
  // The hero follows the selection: focus a bar and it becomes that period's
  // billing, so the number and the chart never describe different things.
  const shownBilled = useCountUp(
    focusedBucket ? focusedBucket.invoicedMinor : (totals?.invoicedMinor ?? 0),
  )
  const money = (minor: number) => formatMoney(minor, currency)

  const reload = () => {
    const now = new Date()
    setOwed(outstandingInvoices(now, owedSort))
    const periods = PERIODS[granularity]
    const all = revenueByPeriod(granularity, periods, now)
    const focusedStart = focused === null ? null : (all[focused]?.start ?? null)
    const from =
      focusedStart ?? stepBack(bucketStart(now, granularity), granularity, periods - 1)
    const to =
      focusedStart === null ? bucketEnd(now, granularity) : stepBack(focusedStart, granularity, -1)
    setBuckets(all)
    setEntries(ledger(from, to))
    setTotals(totalsBetween(from, to))
  }

  const openInvoice = (jobId: string) =>
    router.push({ pathname: '/invoice/[jobId]', params: { jobId } })

  const hasAnything = (totals?.invoiceCount ?? 0) > 0 || owed.length > 0

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.canvas }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabInset + spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.screenTitle, { color: colors.text }]}>Earnings</Text>

        {!hasAnything ? (
          <Card style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>Nothing billed yet</Text>
            <Text style={[styles.emptyBody, { color: colors.textMuted }]}>
              Once you send your first invoice, this is where you will see what you have
              billed, what has been paid, and who still owes you.
            </Text>
          </Card>
        ) : (
          <>
            <Entrance>
              <View style={styles.block}>
                <Segmented
                  accessibilityLabel="Chart period"
                  options={PERIOD_OPTIONS}
                  selected={granularity}
                  onSelect={(next) => {
                    haptics.selection()
                    setFocused(null)
                    setGranularity(next)
                  }}
                />

                {/* The headline sits on the canvas, not inside a card. It is
                    the most important thing on the screen, and a container
                    around it only competed with the chart below. */}
                <View style={styles.hero}>
                  <Text style={[styles.heroLabel, { color: colors.textMuted }]}>
                    {focusedBucket ? focusedBucket.label : 'Billed'}
                  </Text>
                  <Text
                    style={[styles.heroValue, { color: colors.text }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {money(shownBilled)}
                  </Text>
                  <Text style={[styles.heroSub, { color: colors.textMuted }]}>
                    {focusedBucket ? 'Tap the bar again to see every period' : spanLabel(buckets)}
                  </Text>
                </View>

                <RevenueChart
                  buckets={buckets}
                  granularity={granularity}
                  selected={focused}
                  onSelect={setFocused}
                />
              </View>
            </Entrance>

            <Entrance index={1}>
              {/* Two figures divided by a rule, not two cards. They are one
                  comparison — paid against outstanding — and boxing them
                  separately made them read as unrelated statistics. */}
              <View style={[styles.split, { backgroundColor: colors.surface }]}>
                <View style={styles.splitHalf}>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Paid</Text>
                  <Text style={[styles.statValue, { color: colors.success }]} numberOfLines={1}>
                    {money(shownPaid)}
                  </Text>
                </View>
                <View style={[styles.splitRule, { backgroundColor: colors.separator }]} />
                <View style={styles.splitHalf}>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Still owed</Text>
                  <Text style={[styles.statValue, { color: colors.text }]} numberOfLines={1}>
                    {money(shownOwed)}
                  </Text>
                </View>
              </View>
            </Entrance>

            {owed.length > 0 ? (
              <Entrance index={2}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
                    Who owes you
                  </Text>
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`Sorted by ${SORT_LABELS[owedSort]}. Change the order.`}
                    onPress={() =>
                      chooseSort(owedSort, setOwedSort, owed.some((row) => row.dueAt !== null))
                    }
                    style={styles.clear}
                  >
                    <Text style={[styles.clearText, { color: colors.accentText }]}>
                      {SORT_LABELS[owedSort]}
                    </Text>
                  </PressableScale>
                </View>
                <ListGroup>
                  {owed.map((invoice, index) => (
                    <SwipeRow
                      key={invoice.id}
                      right={{
                        label: 'Mark paid',
                        icon: 'checkmark-circle',
                        background: colors.success,
                        onAct: () => {
                          setInvoicePaid(invoice.id, true)
                          haptics.committed()
                          reload()
                        },
                      }}
                    >
                      <ListRow
                        first={index === 0}
                        title={invoice.customerName ?? 'No customer'}
                        accessibilityLabel={[
                          invoice.customerName ?? 'No customer',
                          vehicleLabelText(invoice.vehicleLabel),
                          money(invoice.totalMinor),
                          dueLabel(invoice.dueAt, null) ?? ageLabel(invoice.daysOutstanding),
                        ]
                          .filter(Boolean)
                          .join(', ')}
                        onPress={() => openInvoice(invoice.jobId)}
                        trailing={null}
                        subtitle={
                          <View>
                            <VehicleLine
                              {...(invoice.vehicleLabel ?? { name: null, plate: null })}
                            />
                            <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                              {invoice.number} ·{' '}
                              {dueLabel(invoice.dueAt, null) ??
                                ageLabel(invoice.daysOutstanding)}
                            </Text>
                          </View>
                        }
                        detail={
                          <>
                            <Text style={[styles.rowValue, { color: colors.text }]}>
                              {money(invoice.totalMinor)}
                            </Text>
                            {isOverdue(invoice.dueAt, null) ? (
                              <StatusBadge tone="subtle" status="overdue" />
                            ) : null}
                          </>
                        }
                      />
                    </SwipeRow>
                  ))}
                </ListGroup>
              </Entrance>
            ) : null}

            <Entrance index={3}>
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
                    {focusedBucket ? `Sales ledger · ${focusedBucket.label}` : 'Sales ledger'}
                  </Text>
                  {focusedBucket ? (
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityLabel="Show every period again"
                      onPress={() => {
                        haptics.selection()
                        setFocused(null)
                      }}
                      style={styles.clear}
                    >
                      <Text style={[styles.clearText, { color: colors.accentText }]}>Show all</Text>
                    </PressableScale>
                  ) : null}
                </View>

                {entries.length === 0 ? (
                  <Text style={[styles.ledgerEmpty, { color: colors.textMuted }]}>
                    No invoices in this period.
                  </Text>
                ) : (
                  <ListGroup>
                    {entries.map((entry, index) => (
                      <ListRow
                        key={entry.id}
                        first={index === 0}
                        title={entry.customerName ?? 'No customer'}
                        onPress={() => openInvoice(entry.jobId)}
                        trailing={null}
                        subtitle={
                          <View>
                            <VehicleLine
                              {...(entry.vehicleLabel ?? { name: null, plate: null })}
                            />
                            <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                              {entry.number} · {shortDate(entry.issuedAt)}
                            </Text>
                          </View>
                        }
                        detail={
                          <>
                            <Text style={[styles.rowValue, { color: colors.text }]}>
                              {money(entry.totalMinor)}
                            </Text>
                            <StatusBadge
                              tone="subtle"
                              status={statusOf(entry.number, entry.paid ? 'x' : null, entry.dueAt)}
                            />
                          </>
                        }
                      />
                    ))}
                  </ListGroup>
                )}
              </View>
            </Entrance>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

/** Plain words rather than a raw number — "3 weeks" lands faster than "21 days". */
function ageLabel(days: number): string {
  // A forward-dated invoice is not nought days old. Saying "sent today" would
  // hide a typo in the issue date at exactly the moment it is cheap to fix.
  if (days < 0) return 'dated ahead'
  if (days === 0) return 'sent today'
  if (days === 1) return '1 day'
  if (days < 14) return `${days} days`
  if (days < 60) return `${Math.round(days / 7)} weeks`
  return `${Math.round(days / 30)} months`
}

function shortDate(iso: string): string {
  const date = new Date(iso)
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(date)
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.huge,
    gap: spacing.section,
  },

  screenTitle: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.heading,
    letterSpacing: -0.6,
    paddingTop: spacing.lg,
  },

  hero: { gap: 2 },
  heroLabel: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  heroValue: {
    fontFamily: fontFamily.displayBlack,
    fontSize: fontSize.hero,
    letterSpacing: -1.1,
    ...tabularNumbers,
  },
  heroSub: { fontSize: fontSize.body, marginTop: 2 },

  split: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: radius.lg,
    paddingVertical: spacing.lg,
  },
  splitHalf: { flex: 1, paddingHorizontal: spacing.lg, gap: spacing.xs },
  splitRule: { width: StyleSheet.hairlineWidth },

  block: { gap: spacing.xl },


  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  clear: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.xs },
  clearText: { fontFamily: fontFamily.displaySemi, fontSize: fontSize.body },

  statRow: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, gap: spacing.xs },
  statLabel: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  statValue: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.title,
    letterSpacing: -0.5,
    ...tabularNumbers,
  },

  section: { gap: spacing.md },
  sectionTitle: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    paddingLeft: spacing.xs,
  },

  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    padding: spacing.lg,
    minHeight: 64,
  },
  rowMain: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: fontFamily.displayBold, fontSize: fontSize.bodyLarge },
  rowSub: { fontSize: fontSize.body },
  rowValue: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.bodyLarge,
    ...tabularNumbers,
  },

  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    minHeight: 64,
  },
  ledgerMain: { flex: 1, gap: 2 },
  ledgerName: { fontFamily: fontFamily.displaySemi, fontSize: fontSize.body },
  ledgerMeta: { fontSize: fontSize.body },
  ledgerEnd: { alignItems: 'flex-end', gap: 2 },
  ledgerValue: {
    fontFamily: fontFamily.displayBold,
    fontSize: fontSize.body,
    ...tabularNumbers,
  },
  ledgerState: { fontFamily: fontFamily.displaySemi, fontSize: fontSize.body },
  ledgerEmpty: { fontSize: fontSize.body, padding: spacing.xl },
  ledgerTotal: { fontSize: fontSize.body, paddingLeft: spacing.xs, ...tabularNumbers },

  empty: { gap: spacing.sm },
  emptyTitle: { fontFamily: fontFamily.displayBold, fontSize: fontSize.title },
  emptyBody: { fontSize: fontSize.body, lineHeight: 24 },
})
