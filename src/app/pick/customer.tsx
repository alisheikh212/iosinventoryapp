import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { FlatList, Text, View } from 'react-native'
import { listCustomerSummaries, type CustomerSummary } from '@/db/repositories/customerRepo'
import { updateJob } from '@/db/repositories/jobRepo'
import { listVehiclesForCustomer } from '@/db/repositories/vehicleRepo'
import { Row } from '@/ui/Row'
import { TextField } from '@/ui/TextField'
import { makeStyles } from '@/ui/makeStyles'
import { fontSize, fontWeight, spacing } from '@/ui/tokens'

/**
 * Pick a saved customer for a job. Selecting one also attaches their vehicle
 * when they only have a single vehicle — that is the case that turns a repeat
 * job into a sixty-second job.
 */
export default function PickCustomerScreen() {
  const styles = useStyles()
  const { jobId } = useLocalSearchParams<{ jobId: string }>()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [customers, setCustomers] = useState<CustomerSummary[]>(() => listCustomerSummaries())

  const choose = (customerId: string) => {
    const vehicles = listVehiclesForCustomer(customerId)
    updateJob(jobId, {
      customerId,
      // Only auto-attach when there is no ambiguity; otherwise the job screen
      // offers the vehicle picker.
      vehicleId: vehicles.length === 1 ? vehicles[0].id : null,
    })
    router.back()
  }

  return (
    <View style={styles.screen}>
      <View style={styles.searchBar}>
        <TextField
          value={query}
          onChangeText={(text) => {
            setQuery(text)
            setCustomers(listCustomerSummaries(text))
          }}
          onCommit={(text) => setCustomers(listCustomerSummaries(text))}
          placeholder="Search name, plate or vehicle"
          autoCapitalize="none"
        />
      </View>

      {customers.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>
            {query.trim() === '' ? 'No saved customers' : 'Nothing found'}
          </Text>
          <Text style={styles.emptyBody}>
            Go back and type the customer&apos;s name to create them.
          </Text>
        </View>
      ) : (
        <FlatList
          data={customers}
          keyExtractor={(row) => row.customer.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Row
              title={item.customer.name}
              subtitle={
                item.leadVehicle
                  ? item.vehicleCount === 1
                    ? item.leadVehicle
                    : `${item.leadVehicle} +${item.vehicleCount - 1} more`
                  : item.customer.phone
              }
              onPress={() => choose(item.customer.id)}
            />
          )}
        />
      )}
    </View>
  )
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  searchBar: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  list: { padding: spacing.lg, gap: spacing.sm },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.md },
  emptyTitle: { fontSize: fontSize.heading, fontWeight: fontWeight.bold, color: colors.text },
  emptyBody: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 24 },
}))
