import { StyleSheet, Text, View } from 'react-native'
import { initialsOf } from '@/domain/initials'
import { formatMoney } from '@/domain/money'
import { ListRow } from './List'
import { VehiclePlateChip } from './VehiclePlateChip'
import { useTheme } from './ThemeProvider'
import { fontFamily, fontSize, radius, spacing } from './tokens'

/**
 * A customer in a list.
 *
 * Carries initials rather than a photograph, because the app has no photo of
 * anyone and never will — a grey circle with a silhouette in it would be a
 * placeholder for something that is not coming. Initials are real data and
 * give the column something to scan down.
 *
 * The vehicle sits beneath the name with its plate, so the list is searchable
 * by eye the same way the rest of the app is: by the car.
 */
export function CustomerRow({
  name,
  vehicleName,
  plate,
  outstandingMinor,
  currencyCode,
  first = false,
  onPress,
}: {
  name: string
  vehicleName?: string | null
  plate?: string | null
  /** Unpaid total. Null or zero shows nothing rather than "£0.00". */
  outstandingMinor?: number | null
  currencyCode: string
  first?: boolean
  onPress: () => void
}) {
  const { colors } = useTheme()
  const owes = (outstandingMinor ?? 0) > 0

  return (
    <ListRow
      first={first}
      title={name}
      onPress={onPress}
      accessibilityLabel={[
        name,
        vehicleName,
        plate,
        owes ? `owes ${formatMoney(outstandingMinor as number, currencyCode)}` : null,
      ]
        .filter(Boolean)
        .join(', ')}
      leading={
        <View style={[styles.avatar, { backgroundColor: colors.fill }]}>
          <Text style={[styles.initials, { color: colors.textMuted }]}>{initialsOf(name)}</Text>
        </View>
      }
      subtitle={
        vehicleName || plate ? (
          // Plate first, then the model. The plate cannot shrink and the row
          // also carries an amount, so something has to give — and it should
          // be the guessable half. Leading with the name crushed it to "V…"
          // and "BM…", which told the reader nothing at all.
          <View style={styles.vehicle}>
            <VehiclePlateChip plate={plate} size="sm" />
            {vehicleName ? (
              <Text
                numberOfLines={1}
                style={[styles.vehicleName, { color: colors.textMuted }]}
              >
                {vehicleName}
              </Text>
            ) : null}
          </View>
        ) : undefined
      }
      detail={
        // The amount alone, without a status badge beside it. A customer row
        // shows a figure only when something is owed, so presence carries the
        // meaning and colour is not doing the work on its own — and the badge
        // was costing enough width to crush the vehicle name to "Toyo…".
        owes ? (
          <Text style={[styles.owed, { color: colors.accentText }]}>
            {formatMoney(outstandingMinor as number, currencyCode)}
          </Text>
        ) : undefined
      }
    />
  )
}

const styles = StyleSheet.create({
  avatar: { width: 38, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  initials: { fontFamily: fontFamily.displayBold, fontSize: fontSize.body, letterSpacing: 0.3 },
  vehicle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 3 },
  vehicleName: { fontSize: fontSize.body, flexShrink: 1 },
  // Body size, not bodyLarge. The row has three competing elements and the
  // amount was wide enough to crush the vehicle name to "Toyo…" — it is the
  // figure you glance at, not the one you read a column of.
  owed: { fontFamily: fontFamily.display, fontSize: fontSize.body, letterSpacing: -0.2 },
})
