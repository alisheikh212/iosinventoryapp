import { useLocalSearchParams, useRouter } from 'expo-router'
import { FlatList, Text, View } from 'react-native'
import { getBusiness } from '@/db/repositories/businessRepo'
import { listJobsForVehicle, updateJob } from '@/db/repositories/jobRepo'
import { describeVehicle, listVehiclesForCustomer } from '@/db/repositories/vehicleRepo'
import { regionFor } from '@/region/regions'
import { Button } from '@/ui/Button'
import { ListRow } from '@/ui/List'
import { makeStyles } from '@/ui/makeStyles'
import { fontFamily, fontSize, fontWeight, radius, spacing } from '@/ui/tokens'

/** Pick which of a customer's vehicles this job is for. */
export default function PickVehicleScreen() {
  const styles = useStyles()
  const { jobId, customerId } = useLocalSearchParams<{ jobId: string; customerId: string }>()
  const router = useRouter()

  const vehicles = listVehiclesForCustomer(customerId)
  const region = regionFor(getBusiness()?.regionCode)

  // Counted once here rather than per rendered row.
  const previousJobCounts = new Map(
    vehicles.map((vehicle) => [vehicle.id, listJobsForVehicle(vehicle.id).length]),
  )

  const choose = (vehicleId: string | null) => {
    updateJob(jobId, { vehicleId })
    router.back()
  }

  return (
    <View style={styles.screen}>
      {vehicles.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No vehicles saved</Text>
          <Text style={styles.emptyBody}>
            Go back and enter the vehicle details — it will be saved against this customer.
          </Text>
        </View>
      ) : (
        <FlatList
          data={vehicles}
          keyExtractor={(vehicle) => vehicle.id}
          contentContainerStyle={styles.list}
          renderItem={({ item, index }) => {
            const previous = previousJobCounts.get(item.id) ?? 0
            return (
              <View
                style={[
                  styles.rowWrap,
                  index === 0 && styles.rowFirst,
                  index === vehicles.length - 1 && styles.rowLast,
                ]}
              >
                <ListRow
                  first={index === 0}
                  title={describeVehicle(item) || 'Vehicle'}
                  subtitle={item.plate ? `${region.plateLabel} ${item.plate}` : undefined}
                  detail={
                    previous > 0 ? (
                      <Text style={styles.count}>
                        {previous} previous {previous === 1 ? 'job' : 'jobs'}
                      </Text>
                    ) : undefined
                  }
                  onPress={() => choose(item.id)}
                />
              </View>
            )
          }}
          ListFooterComponent={
            <Button
              label="+ Different vehicle"
              variant="secondary"
              onPress={() => choose(null)}
              style={styles.footerButton}
            />
          }
        />
      )}
    </View>
  )
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.canvas },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxxl },
  rowWrap: { backgroundColor: colors.surface, overflow: 'hidden' },
  rowFirst: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  rowLast: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  count: { fontFamily: fontFamily.displaySemi, fontSize: fontSize.body, color: colors.textMuted },
  footerButton: { marginTop: spacing.md },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.md },
  emptyTitle: { fontSize: fontSize.heading, fontWeight: fontWeight.bold, color: colors.text },
  emptyBody: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 24 },
}))
