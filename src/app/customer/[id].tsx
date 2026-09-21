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
import { formatMoney } from '@/domain/money'
import { initialsOf } from '@/domain/initials'
import { KPIBlock } from '@/ui/KPIBlock'
import { ListGroup, ListRow } from '@/ui/List'
import { VehiclePlateChip } from '@/ui/VehiclePlateChip'
import { VehicleVisual } from '@/ui/VehicleVisual'
import { Section } from '@/ui/Section'
import { useTheme } from '@/ui/ThemeProvider'
import { makeStyles } from '@/ui/makeStyles'
import { fontFamily, fontSize, radius, spacing } from '@/ui/tokens'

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

  const owedMinor = jobs.reduce(
    (total, row) =>
      row.invoiceTotalMinor !== null && row.paidAt === null ? total + row.invoiceTotalMinor : total,
    0,
  )

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Initials and the one figure that matters about a customer: what they
          owe. Shown only when they owe something — a row of £0.00 on every
          settled customer would be noise on the screen you open to chase. */}
      <View style={[styles.header, { backgroundColor: colors.surface }]}>
        <View style={[styles.avatar, { backgroundColor: colors.fill }]}>
          <Text style={[styles.initials, { color: colors.textMuted }]}>
            {initialsOf(customer.name)}
          </Text>
        </View>
        <View style={styles.headerText}>
          <Text numberOfLines={1} style={[styles.headerName, { color: colors.text }]}>
            {customer.name}
          </Text>
          <Text style={[styles.headerMeta, { color: colors.textMuted }]}>
            {jobs.length === 1 ? '1 job' : `${jobs.length} jobs`}
            {vehicles.length > 0
              ? ` · ${vehicles.length === 1 ? '1 vehicle' : `${vehicles.length} vehicles`}`
              : ''}
          </Text>
        </View>
        {owedMinor > 0 ? (
          <KPIBlock label="Owes" value={formatMoney(owedMinor, currency)} tone="warning" size="sm" />
        ) : null}
      </View>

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
              subtitle={<VehiclePlateChip plate={vehicle.plate} size="sm" />}
              leading={
                <VehicleVisual
                  plate={vehicle.plate}
                  make={vehicle.make}
                  model={vehicle.model}
                  size="sm"
                />
              }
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontFamily: fontFamily.displayBold, fontSize: fontSize.bodyLarge, letterSpacing: 0.3 },
  headerText: { flex: 1, gap: 1 },
  headerName: { fontFamily: fontFamily.display, fontSize: fontSize.title, letterSpacing: -0.4 },
  headerMeta: { fontSize: fontSize.body },
  centred: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 24 },
}))
