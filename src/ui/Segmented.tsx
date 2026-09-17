import { StyleSheet, Text, View } from 'react-native'
import { useTheme } from './ThemeProvider'
import { PressableScale } from './motion'
import { fontFamily, fontSize, radius } from './tokens'

/**
 * A row of mutually exclusive options, all visible at once.
 *
 * Used where a picker or a menu would be technically fine but wrong for this
 * audience: with three or fewer short choices, showing them all costs one row
 * and removes a tap plus the need to remember what the other options were.
 *
 * The track behind the segments is what makes it read as one control. Without
 * it — which is how both call sites started — the unselected options looked
 * like stray words sitting next to a button, and only the selected one looked
 * pressable.
 */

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

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, { backgroundColor: colors.fill }]}
    >
      {options.map((option) => {
        const active = option.value === selected
        return (
          <PressableScale
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(option.value)}
            scaleTo={0.97}
            style={[
              styles.option,
              { backgroundColor: active ? colors.primary : 'transparent' },
            ]}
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
  track: { flexDirection: 'row', borderRadius: radius.pill, padding: 4 },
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
