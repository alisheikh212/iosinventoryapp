import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getBusiness } from '@/db/repositories/businessRepo'
import { createDraftJob, listRecentJobs, type JobListRow } from '@/db/repositories/jobRepo'
import { JobHistoryList } from '@/features/jobs/JobHistoryList'
import { Button } from '@/ui/Button'
import { colors, fontSize, fontWeight, spacing } from '@/ui/theme'

/**
 * Home. One obvious action, and the jobs you have already done beneath it.
 */
export default function HomeScreen() {
  const router = useRouter()
  const [jobs, setJobs] = useState<JobListRow[]>([])
  const [currency, setCurrency] = useState('GBP')

  useFocusEffect(
    useCallback(() => {
      setJobs(listRecentJobs())
      const business = getBusiness()
      if (business) setCurrency(business.currencyCode)
    }, []),
  )

  const startJob = () => {
    const business = getBusiness()
    const draft = createDraftJob(business?.defaultLabourRateMinor ?? 0)
    router.push({ pathname: '/job/[id]', params: { id: draft.id } })
  }

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      {jobs.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No jobs yet</Text>
          <Text style={styles.emptyBody}>
            Start a job at the vehicle. Add the work, the parts and the hours, then send
            the invoice before you leave.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          <JobHistoryList jobs={jobs} currencyCode={currency} emptyMessage="" />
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
  list: { padding: spacing.lg },
  footer: { padding: spacing.xl, borderTopWidth: 1, borderTopColor: colors.border },
})
