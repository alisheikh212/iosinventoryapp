import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router'
import { useCallback, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { getBusiness } from '@/db/repositories/businessRepo'
import { getCustomer } from '@/db/repositories/customerRepo'
import { listJobsForVehicle, type JobListRow } from '@/db/repositories/jobRepo'
import { describeVehicle, getVehicle } from '@/db/repositories/vehicleRepo'
import type { Vehicle } from '@/db/schema'
import { JobHistoryList } from '@/features/jobs/JobHistoryList'
import { regionFor } from '@/region/regions'
import { Section } from '@/ui/Section'
import { makeStyles } from '@/ui/makeStyles'
import { fontSize, fontWeight, spacing } from '@/ui/tokens'

/**
 * Service history for one vehicle.
 *
 * This screen is the product's moat — a generic invoicing app cannot answer
 * "what did I do to this truck last time?" (docs/PRD.md §1).
 */
export default function VehicleScreen() {
  const styles = useStyles()
  const { id } = useLocalSearchParams<{ id: string }>()
  const navigation = useNavigation()

  const [vehicle, setVehicle] = useState<Vehicle | null>(null)
  const [ownerName, setOwnerName] = useState<string | null>(null)
  const [jobs, setJobs] = useState<JobListRow[]>([])
  const [currency, setCurrency] = useState('GBP')
  const [regionCode, setRegionCode] = useState<string | null>(null)

  useFocusEffect(
    useCallback(() => {
      const found = getVehicle(id)
      setVehicle(found)
      setJobs(listJobsForVehicle(id))
      setOwnerName(found ? (getCustomer(found.customerId)?.name ?? null) : null)

      const business = getBusiness()
      if (business) {
        setCurrency(business.currencyCode)
        setRegionCode(business.regionCode)
      }
      if (found) navigation.setOptions({ title: describeVehicle(found) || 'Vehicle' })
    }, [id, navigation]),
  )

  if (!vehicle) {
    return (
      <View style={styles.centred}>
        <Text style={styles.body}>This vehicle could not be found.</Text>
      </View>
    )
  }

  const region = regionFor(regionCode)
  const lastMileage = jobs.find((row) => row.job.mileage !== null)?.job.mileage ?? null

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>{describeVehicle(vehicle) || 'Vehicle'}</Text>
        <View style={styles.facts}>
          {vehicle.plate ? (
            <Text style={styles.fact}>
              {region.plateLabel}: <Text style={styles.factValue}>{vehicle.plate}</Text>
            </Text>
          ) : null}
          {lastMileage !== null ? (
            <Text style={styles.fact}>
              Last mileage:{' '}
              <Text style={styles.factValue}>
                {lastMileage.toLocaleString()} {region.distanceUnit}
              </Text>
            </Text>
          ) : null}
          {ownerName ? (
            <Text style={styles.fact}>
              Owner: <Text style={styles.factValue}>{ownerName}</Text>
            </Text>
          ) : null}
        </View>
      </View>

      <Section title="Service history">
        <JobHistoryList
          jobs={jobs}
          currencyCode={currency}
          titleMode="work"
          emptyMessage="No work recorded on this vehicle yet."
        />
      </Section>
    </ScrollView>
  )
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: spacing.xxxl },
  centred: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  header: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.xl,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    gap: spacing.sm,
  },
  title: { fontSize: fontSize.title, fontWeight: fontWeight.bold, color: colors.text },
  facts: { gap: 2 },
  fact: { fontSize: fontSize.body, color: colors.textMuted },
  factValue: { color: colors.text, fontWeight: fontWeight.semibold },

  body: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 24 },
}))
