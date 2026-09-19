import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { FlatList, Text, View } from 'react-native'
import { listCustomerSummaries, type CustomerSummary } from '@/db/repositories/customerRepo'
import { updateJob } from '@/db/repositories/jobRepo'
import { listVehiclesForCustomer } from '@/db/repositories/vehicleRepo'
import { ListRow } from '@/ui/List'
import { TextField } from '@/ui/TextField'
import { makeStyles } from '@/ui/makeStyles'
import { fontFamily, fontSize, fontWeight, radius, spacing } from '@/ui/tokens'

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
          renderItem={({ item, index }) => (
            <View
              style={[
                styles.rowWrap,
                index === 0 && styles.rowFirst,
                index === customers.length - 1 && styles.rowLast,
              ]}
            >
            <ListRow
              first={index === 0}
              title={item.customer.name}
              subtitle={item.leadVehicle ?? item.customer.phone}
              detail={
                item.vehicleCount > 1 ? (
                  <Text style={styles.count}>{item.vehicleCount} vehicles</Text>
                ) : undefined
              }
              onPress={() => choose(item.customer.id)}
            />
            </View>
          )}
        />
      )}
    </View>
  )
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.canvas },
  searchBar: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxxl },
  rowWrap: { backgroundColor: colors.surface, overflow: 'hidden' },
  rowFirst: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  rowLast: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  count: { fontFamily: fontFamily.displaySemi, fontSize: fontSize.body, color: colors.textMuted },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.md },
  emptyTitle: { fontSize: fontSize.heading, fontWeight: fontWeight.bold, color: colors.text },
  emptyBody: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 24 },
}))
