import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { getBusiness } from '@/db/repositories/businessRepo'
import { hasUnsettledWork } from '@/db/repositories/activityRepo'
import {
  createDraftJob,
  findResumableDraft,
  listRecentJobs,
  searchJobs,
  type JobListRow,
} from '@/db/repositories/jobRepo'
import { formatMoney } from '@/domain/money'
import { JobHistoryList } from '@/features/jobs/JobHistoryList'
import { JobPulse } from '@/features/jobs/JobPulse'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { TextField } from '@/ui/TextField'
import { useTheme } from '@/ui/ThemeProvider'
import { useFooterInset } from '@/ui/useTabBarInset'
import { Entrance, PressableScale, useCountUp } from '@/ui/motion'
import { fontFamily, fontSize, spacing, tabularNumbers } from '@/ui/tokens'

/**
 * Home.
 *
 * Opens on the one number a self-employed tradesperson actually wants — what is
 * still owed to them — and puts the work underneath it. The old screen opened
 * on a list and a button, which told them nothing they did not already know.
 *
 * The search box appears only once there are enough jobs to need it; on a new
 * phone it would be a control with nothing to find.
 */
const SEARCH_APPEARS_AT = 5

/** How far the header collapses as the list scrolls under it. */
const HEADER_TRAVEL = 90

export default function HomeScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const tabInset = useFooterInset()

  const [jobs, setJobs] = useState<JobListRow[]>([])
  const [allJobs, setAllJobs] = useState<JobListRow[]>([])
  const [query, setQuery] = useState('')
  const [currency, setCurrency] = useState('GBP')
  const [resumable, setResumable] = useState<JobListRow | null>(null)
  const [resumeDismissed, setResumeDismissed] = useState(false)
  const [alerting, setAlerting] = useState(false)

  const scrollY = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y
  })

  const load = useCallback((search: string) => {
    setJobs(search.trim() === '' ? listRecentJobs() : searchJobs(search))
  }, [])

  useFocusEffect(
    useCallback(() => {
      setAllJobs(listRecentJobs())
      setAlerting(hasUnsettledWork())
      setResumable(findResumableDraft())
      load(query)
      const business = getBusiness()
      if (business) setCurrency(business.currencyCode)
    }, [load, query]),
  )

  /** Unpaid work — the question behind "how am I doing this month". */
  const owedMinor = useMemo(
    () =>
      allJobs.reduce(
        (total, row) =>
          row.invoiceTotalMinor !== null && row.paidAt === null
            ? total + row.invoiceTotalMinor
            : total,
        0,
      ),
    [allJobs],
  )
  const shownOwed = useCountUp(owedMinor)

  const searching = query.trim() !== ''
  const showSearch = allJobs.length >= SEARCH_APPEARS_AT || searching

  const onSearch = (value: string) => {
    setQuery(value)
    load(value)
  }

  const startJob = () => {
    const business = getBusiness()
    const draft = createDraftJob(business?.defaultLabourRateMinor ?? 0)
    router.push({ pathname: '/job/[id]', params: { id: draft.id } })
  }

  // The label fades and the figure shrinks as the list rises, so the number a
  // user opened the app for never quite leaves the screen.
  const greetingStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, HEADER_TRAVEL * 0.6], [1, 0], 'clamp'),
    transform: [
      { translateY: interpolate(scrollY.value, [0, HEADER_TRAVEL], [0, -18], 'clamp') },
    ],
  }))

  const figureStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(scrollY.value, [0, HEADER_TRAVEL], [1, 0.72], 'clamp') },
      { translateY: interpolate(scrollY.value, [0, HEADER_TRAVEL], [0, -30], 'clamp') },
    ],
  }))

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.canvas }]} edges={['top']}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Animated.Text style={[styles.greeting, { color: colors.textMuted }, greetingStyle]}>
              {allJobs.length === 0 ? 'Welcome' : 'Outstanding'}
            </Animated.Text>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={
                alerting ? 'Notifications, something is overdue' : 'Notifications'
              }
              onPress={() => router.push('/notifications')}
              style={[styles.bell, { backgroundColor: colors.surface }]}
            >
              <Ionicons name="notifications-outline" size={20} color={colors.text} />
              {/* A dot only when something is actually late. A permanent
                  badge teaches people to ignore it. */}
              {alerting ? (
                <View
                  style={[
                    styles.bellDot,
                    { backgroundColor: colors.danger, borderColor: colors.surface },
                  ]}
                />
              ) : null}
            </PressableScale>
          </View>
          <Animated.Text
            style={[styles.figure, { color: colors.text }, figureStyle]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatMoney(shownOwed, currency)}
          </Animated.Text>
        </View>

        {allJobs.length > 0 && !searching ? <JobPulse jobs={allJobs} /> : null}

        {resumable && !resumeDismissed && !searching ? (
          <Entrance>
            <Card tone="accent" level={0} style={styles.resume}>
              <Text style={[styles.resumeTitle, { color: colors.text }]}>Unfinished job</Text>
              <Text style={[styles.resumeBody, { color: colors.textMuted }]}>
                {[resumable.customerName, resumable.vehicleDescription, resumable.workSummary]
                  .filter(Boolean)
                  .join(' · ') || 'Started but not invoiced'}
              </Text>
              <Button
                label="Pick up where you left off"
                variant="accent"
                onPress={() =>
                  router.push({ pathname: '/job/[id]', params: { id: resumable.job.id } })
                }
              />
              <PressableScale
                accessibilityRole="button"
                onPress={() => setResumeDismissed(true)}
                style={styles.dismiss}
              >
                <Text style={[styles.dismissText, { color: colors.textMuted }]}>Not now</Text>
              </PressableScale>
            </Card>
          </Entrance>
        ) : null}

        {showSearch ? (
          <TextField
            value={query}
            onChangeText={onSearch}
            onCommit={onSearch}
            placeholder="Name, plate, invoice number or date"
            autoCapitalize="none"
          />
        ) : null}

        {allJobs.length === 0 ? (
          <Entrance>
            {/* Typography, not a container. An empty state has nothing to
                group, so a card around it just draws a box around absence. */}
            <View style={styles.empty}>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>Your first job</Text>
              <Text style={[styles.emptyBody, { color: colors.textMuted }]}>
                Start it at the vehicle. Add the work, the parts and the hours, then send
                the invoice before you drive off.
              </Text>
            </View>
          </Entrance>
        ) : searching && jobs.length === 0 ? (
          <View style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>Nothing found</Text>
            <Text style={[styles.emptyBody, { color: colors.textMuted }]}>
              Nothing matches “{query.trim()}”. Try a customer name, a registration, an
              invoice number like INV-0001, or a date like 2026-08.
            </Text>
          </View>
        ) : (
          <JobHistoryList
            jobs={jobs}
            currencyCode={currency}
            emptyMessage=""
            onChanged={() => {
              setAllJobs(listRecentJobs())
              load(query)
            }}
          />
        )}
      </Animated.ScrollView>

      <View
        style={[styles.footer, { backgroundColor: colors.canvas, paddingBottom: tabInset }]}
      >
        {/* Orange, not the inverted near-black. This is the app's signature
            action and the one place the brand colour should be unmissable. */}
        <Button label="+  New job" variant="accent" emphasis="cta" onPress={startJob} />
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.huge,
    gap: spacing.lg,
  },

  header: { paddingTop: spacing.lg, paddingBottom: spacing.md },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bell: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
  },
  greeting: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  figure: {
    fontFamily: fontFamily.displayBlack,
    fontSize: fontSize.hero,
    letterSpacing: -1.1,
    marginTop: spacing.xs,
    ...tabularNumbers,
  },

  resume: { gap: spacing.md },
  resumeTitle: { fontFamily: fontFamily.displayBold, fontSize: fontSize.bodyLarge },
  resumeBody: { fontSize: fontSize.body, lineHeight: 22 },
  dismiss: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  dismissText: { fontSize: fontSize.body },

  empty: { gap: spacing.sm, paddingHorizontal: spacing.xs, paddingTop: spacing.sm },
  emptyTitle: { fontFamily: fontFamily.displayBold, fontSize: fontSize.title },
  emptyBody: { fontSize: fontSize.body, lineHeight: 24 },

  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.md },
})
