import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  withSpring,
} from 'react-native-reanimated'
import { useTheme } from './ThemeProvider'
import { PressableScale } from './motion'
import { fontFamily, fontSize, radius, spring } from './tokens'

/**
 * A row of mutually exclusive options, all visible at once.
 *
 * Used where a picker or a menu would be technically fine but wrong for this
 * audience: with four or fewer short choices, showing them all costs one row
 * and removes a tap plus the need to remember what the other options were.
 *
 * The track behind the segments is what makes it read as one control. Without
 * it — which is how both call sites started — the unselected options looked
 * like stray words sitting next to a button, and only the selected one looked
 * pressable.
 *
 * The selected pill is a single element that slides, rather than a background
 * that switches on and off per segment. That is what makes the control read as
 * one physical switch being moved instead of two lights blinking, and it also
 * means the label under the thumb never flickers mid-transition. It yields to
 * Reduce Motion, where the pill simply appears in its new place.
 */

const PADDING = 4

type Props<T extends string> = {
  options: readonly { value: T; label: string }[]
  selected: T
  onSelect: (value: T) => void
  /** Describes the group to VoiceOver, e.g. "Chart period". */
  accessibilityLabel?: string
}

export function Segmented<T extends string>({
  options,
  selected,
  onSelect,
  accessibilityLabel,
}: Props<T>) {
  const { colors } = useTheme()
  const reduced = useReducedMotion()
  const [trackWidth, setTrackWidth] = useState(0)

  const index = Math.max(
    0,
    options.findIndex((option) => option.value === selected),
  )
  const segmentWidth = trackWidth > 0 ? (trackWidth - PADDING * 2) / options.length : 0

  const thumb = useAnimatedStyle(() => {
    const x = segmentWidth * index
    return {
      width: segmentWidth,
      transform: [{ translateX: reduced ? x : withSpring(x, spring.gentle) }],
    }
  })

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
      style={[styles.track, { backgroundColor: colors.fill }]}
    >
      {segmentWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.thumb, { backgroundColor: colors.primary }, thumb]}
        />
      ) : null}

      {options.map((option) => {
        const active = option.value === selected
        return (
          <PressableScale
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(option.value)}
            scaleTo={0.97}
            style={styles.option}
          >
            <Text
              numberOfLines={1}
              style={[styles.label, { color: active ? colors.textInverse : colors.textMuted }]}
            >
              {option.label}
            </Text>
          </PressableScale>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: radius.pill, padding: PADDING },
  thumb: {
    position: 'absolute',
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    borderRadius: radius.pill,
  },
  option: {
    flex: 1,
    minHeight: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  label: { fontFamily: fontFamily.displaySemi, fontSize: fontSize.body },
})
