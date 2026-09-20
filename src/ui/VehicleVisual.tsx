import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import {
  resolveVehicleVisual,
  VEHICLE_LOGOS,
  type VehicleVisualMode,
} from '@/domain/vehicleVisual'
import { useTheme } from './ThemeProvider'
import { VehiclePlateChip, type PlateSize } from './VehiclePlateChip'
import { fontFamily, fontSize, radius, spacing } from './tokens'

/**
 * The visual identity of a vehicle, wherever one appears.
 *
 * Which representation it draws is decided by `resolveVehicleVisual`, a pure
 * function tested on its own — this component only knows how to draw each
 * outcome. The order is photo, logo, silhouette, plate, nothing.
 *
 * **The silhouette is drawn, not an asset.** It scales cleanly from a 44pt
 * list thumbnail to a hero, recolours with the theme, and adds nothing to the
 * bundle. It is also deliberately a *generic* outline: a Transit and a Corsa
 * get the same shape, which is honest, where a stock image of the wrong car
 * would quietly invite someone to trust a detail the app invented.
 *
 * **A missing vehicle renders nothing.** No grey box, no placeholder car. An
 * empty frame reads as a fault; absence reads as absence.
 */

export type VehicleVisualSize = 'sm' | 'md' | 'lg' | 'hero'

const SIZE: Record<VehicleVisualSize, { box: number; plate: PlateSize }> = {
  sm: { box: 44, plate: 'sm' },
  md: { box: 64, plate: 'sm' },
  lg: { box: 96, plate: 'md' },
  hero: { box: 176, plate: 'lg' },
}

export function VehicleVisual({
  plate,
  make,
  model,
  photoUri,
  size = 'md',
  showPlate = false,
  style,
}: {
  plate?: string | null
  make?: string | null
  model?: string | null
  photoUri?: string | null
  size?: VehicleVisualSize
  /** Draws the plate beneath the visual. Off in rows that show it themselves. */
  showPlate?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const mode = resolveVehicleVisual({ plate, make, model, photoUri, logos: VEHICLE_LOGOS })
  if (mode.kind === 'none') return null

  const spec = SIZE[size]

  return (
    <View style={[styles.wrap, style]}>
      <Frame mode={mode} box={spec.box} size={size} />
      {showPlate && mode.kind !== 'plate' ? (
        <VehiclePlateChip plate={plate} size={spec.plate} />
      ) : null}
    </View>
  )
}

function Frame({
  mode,
  box,
  size,
}: {
  // 'none' is filtered out by the caller, which returns null before reaching
  // here — narrowing it away keeps this function total.
  mode: Exclude<VehicleVisualMode, { kind: 'none' }>
  box: number
  size: VehicleVisualSize
}) {
  const { colors } = useTheme()

  // The plate is identity enough on its own; boxing it inside an empty frame
  // would only draw attention to what is missing.
  if (mode.kind === 'plate') {
    return <VehiclePlateChip plate={mode.plate} size={SIZE[size].plate} isHighlighted />
  }

  const frame = [
    styles.frame,
    {
      width: box,
      height: box,
      borderRadius: size === 'hero' ? radius.lg : radius.md,
      backgroundColor: colors.surfaceSunken,
    },
  ]

  if (mode.kind === 'photo') {
    return <Image source={{ uri: mode.uri }} style={frame} resizeMode="cover" />
  }

  if (mode.kind === 'logo') {
    return (
      <View style={frame}>
        <Image
          source={{ uri: mode.asset }}
          style={{ width: box * 0.6, height: box * 0.6 }}
          resizeMode="contain"
          accessibilityLabel={mode.make}
        />
      </View>
    )
  }

  return (
    <View style={frame} accessibilityLabel={mode.label ?? 'Vehicle'}>
      <CarOutline size={box * 0.72} colour={colors.borderStrong} />
    </View>
  )
}

/**
 * A car in side profile, reduced to the silhouette that still reads as one at
 * 30pt: roof line, glasshouse, body, two wheels. Any more detail becomes mud
 * at list size and any less stops being a car.
 */
function CarOutline({ size, colour }: { size: number; colour: string }) {
  return (
    <Svg width={size} height={size * 0.46} viewBox="0 0 100 46">
      <Path
        d="M6 32c0-6 3-8 8-9l9-11c2-2.4 4-3.4 7-3.4h26c3 0 5 1 7 3.2l8 10.6 14 3c4 .9 6 3 6 6.6v3c0 1.4-1 2.4-2.4 2.4H84"
        fill="none"
        stroke={colour}
        strokeWidth={3.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M6 37h10M40 37h28"
        fill="none"
        stroke={colour}
        strokeWidth={3.2}
        strokeLinecap="round"
      />
      {/* The break between windscreen and rear glass — the one interior line
          worth keeping, because without it the body reads as a van. */}
      <Path d="M50 9v13" fill="none" stroke={colour} strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M18 22h62" fill="none" stroke={colour} strokeWidth={2.4} strokeLinecap="round" />
      <Circle cx={28} cy={37} r={6.5} fill="none" stroke={colour} strokeWidth={3.2} />
      <Circle cx={76} cy={37} r={6.5} fill="none" stroke={colour} strokeWidth={3.2} />
    </Svg>
  )
}

/** The make and model on one line, for use beside a visual. */
export function VehicleName({
  make,
  model,
  year,
}: {
  make?: string | null
  model?: string | null
  year?: number | string | null
}) {
  const { colors } = useTheme()
  const text = [year, make, model].filter(Boolean).join(' ')
  if (!text) return null

  return (
    <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
      {text}
    </Text>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'flex-start', gap: spacing.sm },
  frame: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  name: {
    fontFamily: fontFamily.displayBold,
    fontSize: fontSize.bodyLarge,
    letterSpacing: -0.2,
  },
})
