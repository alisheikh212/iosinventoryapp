import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Alert, Linking, ScrollView, Text, View } from 'react-native'
import { getBusiness } from '@/db/repositories/businessRepo'
import { getCustomer } from '@/db/repositories/customerRepo'
import { listJobsForCustomer, type JobListRow } from '@/db/repositories/jobRepo'
import { describeVehicle, listVehiclesForCustomer } from '@/db/repositories/vehicleRepo'
import type { Customer, Vehicle } from '@/db/schema'
import { JobHistoryList } from '@/features/jobs/JobHistoryList'
import { Ionicons } from '@expo/vector-icons'
import { ListGroup, ListRow } from '@/ui/List'
import { Section } from '@/ui/Section'
import { useTheme } from '@/ui/ThemeProvider'
import { makeStyles } from '@/ui/makeStyles'
import { fontSize, spacing } from '@/ui/tokens'

/**
 * A customer, their vehicles, and everything done for them.
 *
 * The contact details are actions rather than text. Chasing an unpaid invoice
 * is the commonest reason to open this screen, and having the number on screen
 * but not dialable meant copying it out by hand — the app knew the number and
 * made the user do the work anyway.
 */
export default function CustomerScreen() {
  const styles = useStyles()
  const { colors } = useTheme()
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

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {customer.phone || customer.email ? (
        <ListGroup title="Contact">
          {customer.phone ? (
            <ListRow
              first
              title={customer.phone}
              subtitle="Phone"
              leading={<Ionicons name="call-outline" size={20} color={colors.accentText} />}
              trailing={null}
              accessibilityLabel={`Call ${customer.name} on ${customer.phone}`}
              onPress={() => openLink(`tel:${customer.phone}`, 'start a call')}
            />
          ) : null}
          {customer.email ? (
            <ListRow
              first={!customer.phone}
              title={customer.email}
              subtitle="Email"
              leading={<Ionicons name="mail-outline" size={20} color={colors.accentText} />}
              trailing={null}
              accessibilityLabel={`Email ${customer.name} at ${customer.email}`}
              onPress={() => openLink(`mailto:${customer.email}`, 'open your email app')}
            />
          ) : null}
        </ListGroup>
      ) : null}

      {vehicles.length === 0 ? (
        <Section title="Vehicles">
          <Text style={styles.body}>No vehicles saved yet.</Text>
        </Section>
      ) : (
        <ListGroup title={vehicles.length === 1 ? 'Vehicle' : 'Vehicles'}>
          {vehicles.map((vehicle, index) => (
            <ListRow
              key={vehicle.id}
              first={index === 0}
              title={describeVehicle(vehicle) || 'Vehicle'}
              subtitle={vehicle.plate}
              onPress={() =>
                router.push({ pathname: '/vehicle/[id]', params: { id: vehicle.id } })
              }
            />
          ))}
        </ListGroup>
      )}

      <Section title="Job history">
        <JobHistoryList
          jobs={jobs}
          currencyCode={currency}
          titleMode="vehicle"
          emptyMessage="No jobs for this customer yet."
          onChanged={() => setJobs(listJobsForCustomer(id))}
        />
      </Section>
    </ScrollView>
  )
}

/**
 * Hands off to the phone or mail app, and says so plainly when it cannot.
 *
 * `canOpenURL` is checked rather than assumed: an iPad or a simulator has no
 * dialler, and a tap that silently does nothing reads as a broken app.
 */
async function openLink(url: string, what: string): Promise<void> {
  const supported = await Linking.canOpenURL(url).catch(() => false)
  if (!supported) {
    Alert.alert('Not available', `This device cannot ${what}.`)
    return
  }
  await Linking.openURL(url).catch(() => {
    Alert.alert('Not available', `This device cannot ${what}.`)
  })
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.section },
  centred: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 24 },
}))
