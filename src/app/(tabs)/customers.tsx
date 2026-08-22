import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { FlatList, Text, View } from 'react-native'
import { listCustomerSummaries, type CustomerSummary } from '@/db/repositories/customerRepo'
import { Row } from '@/ui/Row'
import { TextField } from '@/ui/TextField'
import { makeStyles } from '@/ui/makeStyles'
import { fontSize, fontWeight, spacing } from '@/ui/tokens'

/**
 * Customer list with search. Search matches the plate and the make/model as
 * well as the name — "that black Transit, AB18 something" is how a mechanic
 * actually remembers a job.
 */
export default function CustomersScreen() {
  const styles = useStyles()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [customers, setCustomers] = useState<CustomerSummary[]>([])

  const load = useCallback((text: string) => {
    setCustomers(listCustomerSummaries(text))
  }, [])

  useFocusEffect(
    useCallback(() => {
      load(query)
    }, [load, query]),
  )

  return (
    <View style={styles.screen}>
      <View style={styles.searchBar}>
        <TextField
          value={query}
          onChangeText={(text) => {
            setQuery(text)
            load(text)
          }}
          onCommit={load}
          placeholder="Search name, plate or vehicle"
          autoCapitalize="none"
        />
      </View>

      {customers.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>
            {query.trim() === '' ? 'No customers yet' : 'Nothing found'}
          </Text>
          <Text style={styles.emptyBody}>
            {query.trim() === ''
              ? 'Customers are saved automatically when you create a job for them.'
              : 'Try part of a name, a registration, or a make and model.'}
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
              subtitle={vehicleSummary(item)}
              onPress={() =>
                router.push({ pathname: '/customer/[id]', params: { id: item.customer.id } })
              }
            />
          )}
        />
      )}
    </View>
  )
}

function vehicleSummary({ leadVehicle, vehicleCount }: CustomerSummary): string | null {
  if (!leadVehicle) return null
  return vehicleCount === 1 ? leadVehicle : `${leadVehicle} +${vehicleCount - 1} more`
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  searchBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  list: { padding: spacing.lg, gap: spacing.sm },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.md },
  emptyTitle: { fontSize: fontSize.heading, fontWeight: fontWeight.bold, color: colors.text },
  emptyBody: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 24 },
}))
