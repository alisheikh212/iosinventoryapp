import { useState } from 'react'
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useTheme } from './ThemeProvider'
import { duration, fontFamily, fontSize, MIN_TOUCH_TARGET, radius, spacing } from './tokens'

/**
 * Text entry that holds its own draft while the user types and commits on blur.
 *
 * The app autosaves per field rather than on an explicit save, so `onCommit`
 * writes straight to SQLite. Keeping the draft local means a re-render from
 * that write cannot yank characters out from under the keyboard.
 *
 * Visually these are filled rather than outlined. An outline at rest competes
 * with every card edge on the screen; a soft fill reads as "you can type here"
 * without adding another line to the page. The border only appears on focus,
 * where it has a job to do.
 */

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput)

type Props = {
  label?: string
  /** The stored value. Adopted whenever it changes and the field is not focused. */
  value: string
  /** Called on blur with the edited text. */
  onCommit: (value: string) => void
  /** Optional live updates, for fields that drive something as you type. */
  onChangeText?: (value: string) => void
  placeholder?: string
  keyboardType?: KeyboardTypeOptions
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'
  multiline?: boolean
  /** Clears the field after a successful commit — used for "add another" rows. */
  clearOnCommit?: boolean
  /** Marks a value that came from a voice note, so it invites checking. */
  fromVoice?: boolean
  style?: StyleProp<ViewStyle>
}

export function TextField({
  label,
  value,
  onCommit,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  multiline = false,
  clearOnCommit = false,
  fromVoice = false,
  style,
}: Props) {
  const { colors } = useTheme()
  const [draft, setDraft] = useState(value)
  const [focused, setFocused] = useState(false)
  const [adopted, setAdopted] = useState(value)
  const focus = useSharedValue(0)

  // Adopt external changes (a voice fill, a reset) but never while typing.
  // Adjusted during render rather than in an effect, so the field never paints
  // a stale value first — see react.dev "adjusting state when a prop changes".
  if (value !== adopted && !focused) {
    setAdopted(value)
    setDraft(value)
  }

  // A field appears both on the canvas and inside a white card, so its resting
  // state is a surface with a hairline rather than a tinted fill — a fill that
  // reads on one background disappears on the other.
  const resting = fromVoice ? colors.voiceTint : colors.surface
  const restingBorder = fromVoice ? colors.accent : colors.border

  const animated = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focus.get(), [0, 1], [restingBorder, colors.accent]),
    backgroundColor: interpolateColor(focus.get(), [0, 1], [resting, colors.surface]),
  }))

  return (
    <View style={[styles.container, style]}>
      {label ? (
        <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      ) : null}
      <AnimatedTextInput
        value={draft}
        onChangeText={(next) => {
          setDraft(next)
          onChangeText?.(next)
        }}
        onFocus={() => {
          setFocused(true)
          focus.set(withTiming(1, { duration: duration.fast }))
        }}
        onBlur={() => {
          setFocused(false)
          focus.set(withTiming(0, { duration: duration.fast }))
          onCommit(draft)
          if (clearOnCommit) setDraft('')
        }}
        placeholder={placeholder}
        placeholderTextColor={colors.borderStrong}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        multiline={multiline}
        accessibilityLabel={label ?? placeholder}
        style={[styles.input, { color: colors.text }, multiline && styles.multiline, animated]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  label: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 0.2,
  },
  input: {
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: fontSize.bodyLarge,
  },
  multiline: {
    minHeight: MIN_TOUCH_TARGET * 1.6,
    textAlignVertical: 'top',
  },
})
