import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getBusiness } from '@/db/repositories/businessRepo'
import {
  createDraftJob,
  findResumableDraft,
  listRecentJobs,
  searchJobs,
  type JobListRow,
} from '@/db/repositories/jobRepo'
import { JobHistoryList } from '@/features/jobs/JobHistoryList'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/TextField'
import { colors, fontSize, fontWeight, MIN_TOUCH_TARGET, radius, spacing } from '@/ui/theme'

/**
 * Home. One obvious action, and the jobs you have already done beneath it.
 *
 * The search box only appears once there are enough jobs to need it — on a new
 * phone it would be a control with nothing to find.
 */
const SEARCH_APPEARS_AT = 5

export default function HomeScreen() {
  const router = useRouter()
  const [jobs, setJobs] = useState<JobListRow[]>([])
  const [query, setQuery] = useState('')
  const [totalJobs, setTotalJobs] = useState(0)
  const [currency, setCurrency] = useState('GBP')
  const [resumable, setResumable] = useState<JobListRow | null>(null)
  const [resumeDismissed, setResumeDismissed] = useState(false)

  const load = useCallback((search: string) => {
    setJobs(search.trim() === '' ? listRecentJobs() : searchJobs(search))
  }, [])

  useFocusEffect(
    useCallback(() => {
      setTotalJobs(listRecentJobs().length)
      setResumable(findResumableDraft())
      load(query)
      const business = getBusiness()
      if (business) setCurrency(business.currencyCode)
    }, [load, query]),
  )

  const onSearch = (value: string) => {
    setQuery(value)
    load(value)
  }

  const startJob = () => {
    const business = getBusiness()
    const draft = createDraftJob(business?.defaultLabourRateMinor ?? 0)
    router.push({ pathname: '/job/[id]', params: { id: draft.id } })
  }

  const searching = query.trim() !== ''
  const showSearch = totalJobs >= SEARCH_APPEARS_AT || searching

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      {totalJobs === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No jobs yet</Text>
          <Text style={styles.emptyBody}>
            Start a job at the vehicle. Add the work, the parts and the hours, then send
            the invoice before you leave.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {resumable && !resumeDismissed && !searching ? (
            <View style={styles.resume}>
              <Text style={styles.resumeTitle}>Unfinished job</Text>
              <Text style={styles.resumeBody}>
                {[resumable.customerName, resumable.vehicleDescription, resumable.workSummary]
                  .filter(Boolean)
                  .join(' · ') || 'Started but not invoiced'}
              </Text>
              <View style={styles.resumeActions}>
                <Button
                  label="Pick up where you left off"
                  onPress={() =>
                    router.push({ pathname: '/job/[id]', params: { id: resumable.job.id } })
                  }
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setResumeDismissed(true)}
                  style={styles.resumeDismiss}
                >
                  <Text style={styles.resumeDismissText}>Not now</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {showSearch ? (
            <View style={styles.search}>
              <TextField
                value={query}
                onChangeText={onSearch}
                onCommit={onSearch}
                placeholder="Name, plate, invoice number or date"
                autoCapitalize="none"
              />
            </View>
          ) : null}

          {searching && jobs.length === 0 ? (
            <Text style={styles.noResults}>
              Nothing matches “{query.trim()}”. Try a customer name, a registration, an
              invoice number like INV-0001, or a date like 2026-08.
            </Text>
          ) : (
            <JobHistoryList jobs={jobs} currencyCode={currency} emptyMessage="" />
          )}
        </ScrollView>
      )}

      <View style={styles.footer}>
        <Button label="+ NEW JOB" emphasis="cta" onPress={startJob} />
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.md },
  emptyTitle: { fontSize: fontSize.heading, fontWeight: fontWeight.bold, color: colors.text },
  emptyBody: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 24 },
  list: { padding: spacing.lg, gap: spacing.md },
  search: { paddingBottom: spacing.xs },

  resume: {
    borderWidth: 2,
    borderColor: colors.accent,
    borderRadius: radius.md,
    backgroundColor: colors.voiceTint,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  resumeTitle: { fontSize: fontSize.bodyLarge, fontWeight: fontWeight.bold, color: colors.text },
  resumeBody: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 22 },
  resumeActions: { gap: spacing.sm, paddingTop: spacing.xs },
  resumeDismiss: { minHeight: MIN_TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
  resumeDismissText: { fontSize: fontSize.body, color: colors.textMuted },
  noResults: {
    fontSize: fontSize.body,
    color: colors.textMuted,
    lineHeight: 24,
    paddingVertical: spacing.xl,
  },
  footer: { padding: spacing.xl, borderTopWidth: 1, borderTopColor: colors.border },
})
