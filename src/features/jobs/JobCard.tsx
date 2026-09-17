import { StyleSheet, Text, View } from 'react-native'
import { vehicleLabelText, type VehicleLabel } from '@/db/repositories/vehicleRepo'
import { useTheme } from '@/ui/ThemeProvider'
import { VehicleLine } from './VehicleLine'
import { PressableScale } from '@/ui/motion'
import { fontFamily, fontSize, radius, spacing, tabularNumbers } from '@/ui/tokens'

/**
 * One job in a list.
 *
 * This card carries most of the app's character, because it is the thing a user
 * sees more than any other screen. Three deliberate choices:
 *
 *   - The amount is the largest thing on the row, set in Manrope with tabular
 *     figures so a column of them lines up on the decimal point. It is the
 *     number people scan for.
 *   - Paid state is a filled pill, not coloured text. Colour alone fails for
 *     the ~8% of men with a colour vision deficiency — a notable share of this
 *     audience — so the state is carried by shape and word as well as hue.
 *   - A draft reads as a quiet outline rather than a loud warning. It is not a
 *     problem, it is just work in progress.
 */

export type JobCardProps = {
  title: string
  subtitle: string
  /**
   * The vehicle, on its own line. Null hides the line rather than reserving
   * empty space, so a job with no vehicle attached keeps a compact row.
   */
  vehicle?: VehicleLabel | null
  amount: string
  state: 'draft' | 'paid' | 'unpaid'
  onPress: () => void
}

export function JobCard({ title, subtitle, vehicle, amount, state, onPress }: JobCardProps) {
  const { colors, elevation } = useTheme()

  const pill = {
    paid: { background: colors.successSoft, text: colors.success, label: 'Paid' },
    unpaid: { background: colors.accentSoft, text: colors.accentText, label: 'Unpaid' },
    draft: { background: colors.surfaceSunken, text: colors.textMuted, label: 'Draft' },
  }[state]

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={[title, vehicleLabelText(vehicle ?? null), subtitle, amount, pill.label]
        .filter(Boolean)
        .join('. ')}
      onPress={onPress}
      style={[styles.card, { backgroundColor: colors.surface }, elevation(1)]}
    >
      <View style={styles.top}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.amount, { color: colors.text }]} numberOfLines={1}>
          {amount}
        </Text>
      </View>

      <VehicleLine {...(vehicle ?? { name: null, plate: null })} />

      <View style={styles.bottom}>
        <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
          {subtitle}
        </Text>
        <View style={[styles.pill, { backgroundColor: pill.background }]}>
          <Text style={[styles.pillText, { color: pill.text }]}>{pill.label}</Text>
        </View>
      </View>
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
  title: {
    flex: 1,
    fontFamily: fontFamily.displayBold,
    fontSize: fontSize.bodyLarge,
    letterSpacing: -0.2,
  },
  amount: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.title,
    letterSpacing: -0.5,
    ...tabularNumbers,
  },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  subtitle: { flex: 1, fontSize: fontSize.body, lineHeight: 22 },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  pillText: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 0.2,
  },
})
