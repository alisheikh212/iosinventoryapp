import { StyleSheet, Text, View } from 'react-native'
import { useTheme } from '@/ui/ThemeProvider'
import { fontFamily, fontSize, spacing } from '@/ui/tokens'

/**
 * The vehicle on one line of a list: what it is, then its plate.
 *
 * The two halves are separate elements rather than one string for a specific
 * reason. As a single line, "Volkswagen Golf · AB37 MJU" overflows a phone-width
 * row and truncates from the right — which eats the plate and leaves
 * "Volkswagen Golf · AB37 M…". That is precisely backwards: the model is the
 * guessable part and the plate is the identifier. Here the name shrinks and the
 * plate never does.
 */
export function VehicleLine({ name, plate }: { name: string | null; plate: string | null }) {
  const { colors } = useTheme()
  if (!name && !plate) return null

  return (
    <View style={styles.row}>
      {name ? (
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {name}
        </Text>
      ) : null}
      {name && plate ? (
        <Text style={[styles.separator, { color: colors.textMuted }]}>·</Text>
      ) : null}
      {plate ? (
        <Text style={[styles.plate, { color: colors.text }]} numberOfLines={1}>
          {plate}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  // flexShrink on the name and none on the plate is the whole point of this
  // component; changing it re-introduces the truncated-plate bug.
  name: {
    flexShrink: 1,
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: -0.1,
  },
  separator: { fontSize: fontSize.body },
  plate: {
    flexShrink: 0,
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 0.2,
  },
})
