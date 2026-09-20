import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { formatPlate } from '@/domain/plate'
import { useTheme } from './ThemeProvider'
import { fontFamily } from './tokens'

/**
 * A registration plate, drawn as one.
 *
 * The signature element of the interface and its primary identity anchor: a
 * mechanic recognises a job by the plate long before the customer's name, and
 * this is the thing being matched against a windscreen on a driveway.
 *
 * **It does not follow the theme.** A plate is yellow with black text in the
 * real world, and it reads as a plate because of that — tinting it to suit
 * dark mode would turn an object borrowed from outside the app into just
 * another chip inside it. The same colours in both themes is the whole point.
 *
 * **It never shrinks its text to fit.** A plate that has been squeezed is no
 * longer scannable, which is the only reason it is here. Long plates — Irish,
 * Dutch, anything unusual — step the whole chip down a size instead, so the
 * glyphs stay at a readable weight and the chip gives up the space.
 */

export type PlateSize = 'sm' | 'md' | 'lg'

const SPEC: Record<PlateSize, { font: number; padH: number; padV: number; radius: number }> = {
  sm: { font: 15, padH: 8, padV: 3, radius: 5 },
  md: { font: 19, padH: 10, padV: 4, radius: 6 },
  lg: { font: 26, padH: 14, padV: 6, radius: 8 },
}

/** Long plates drop a step rather than compressing. */
const SMALLER: Record<PlateSize, PlateSize> = { lg: 'md', md: 'sm', sm: 'sm' }

export function VehiclePlateChip({
  plate,
  size = 'md',
  isHighlighted = false,
  style,
}: {
  plate: string | null | undefined
  size?: PlateSize
  /** Lifts the chip with a ring, for the one plate a screen is about. */
  isHighlighted?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const { colors } = useTheme()
  const text = formatPlate(plate)
  if (text === null) return null

  const spec = SPEC[text.length > 9 ? SMALLER[size] : size]

  return (
    <View
      accessibilityRole="text"
      // Read out with spaces between characters so VoiceOver says the plate
      // rather than attempting it as a word.
      accessibilityLabel={`Registration ${text.split('').join(' ')}`}
      style={[
        styles.chip,
        {
          backgroundColor: colors.plate,
          borderColor: isHighlighted ? colors.plateInk : colors.plateEdge,
          borderWidth: isHighlighted ? 2 : StyleSheet.hairlineWidth,
          borderRadius: spec.radius,
          paddingHorizontal: spec.padH,
          paddingVertical: spec.padV,
        },
        style,
      ]}
    >
      <Text
        numberOfLines={1}
        style={[styles.text, { color: colors.plateInk, fontSize: spec.font }]}
      >
        {text}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  chip: { alignSelf: 'flex-start' },
  text: {
    fontFamily: fontFamily.display,
    // Plates are set wide in reality, and the extra tracking is most of what
    // makes this read as one rather than as a yellow label.
    letterSpacing: 1.1,
    includeFontPadding: false,
  },
})
