import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { getBusiness } from '@/db/repositories/businessRepo'
import { getCustomer } from '@/db/repositories/customerRepo'
import { listJobsForCustomer, type JobListRow } from '@/db/repositories/jobRepo'
import { describeVehicle, listVehiclesForCustomer } from '@/db/repositories/vehicleRepo'
import type { Customer, Vehicle } from '@/db/schema'
import { JobHistoryList } from '@/features/jobs/JobHistoryList'
import { Row } from '@/ui/Row'
import { Section } from '@/ui/Section'
import { makeStyles } from '@/ui/makeStyles'
import { fontSize, spacing } from '@/ui/tokens'

/** A customer, their vehicles, and everything done for them. */
export default function CustomerScreen() {
  const styles = useStyles()
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const navigation = useNavigation()

  const [customer, setCustomer] = useState<Customer | null>(null)
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [jobs, setJobs] = useState<JobListRow[]>([])
  const [currency, setCurrency] = useState('GBP')

  useFocusEffect(
    useCallback(() => {
      const found = getCustomer(id)
      setCustomer(found)
      setVehicles(listVehiclesForCustomer(id))
      setJobs(listJobsForCustomer(id))
      const business = getBusiness()
      if (business) setCurrency(business.currencyCode)
      if (found) navigation.setOptions({ title: found.name })
    }, [id, navigation]),
  )

  if (!customer) {
    return (
      <View style={styles.centred}>
        <Text style={styles.body}>This customer could not be found.</Text>
      </View>
    )
  }

  const contact = [customer.phone, customer.email].filter(Boolean).join(' · ')

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {contact ? (
        <Section title="Contact">
          <Text style={styles.body}>{contact}</Text>
        </Section>
      ) : null}

      <Section title={vehicles.length === 1 ? 'Vehicle' : 'Vehicles'}>
        {vehicles.length === 0 ? (
          <Text style={styles.body}>No vehicles saved yet.</Text>
        ) : (
          vehicles.map((vehicle) => (
            <Row
              key={vehicle.id}
              title={describeVehicle(vehicle) || 'Vehicle'}
              subtitle={vehicle.plate}
              onPress={() =>
                router.push({ pathname: '/vehicle/[id]', params: { id: vehicle.id } })
              }
            />
          ))
        )}
      </Section>

      <Section title="Job history">
        <JobHistoryList
          jobs={jobs}
          currencyCode={currency}
          titleMode="vehicle"
          emptyMessage="No jobs for this customer yet."
        />
      </Section>
    </ScrollView>
  )
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: spacing.xxxl },
  centred: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 24 },
}))
