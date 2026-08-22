import { useState } from 'react'
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type ViewStyle,
} from 'react-native'
import { colors, fontSize, fontWeight, MIN_TOUCH_TARGET, radius, spacing } from './theme'

/**
 * Text entry that holds its own draft while the user types and commits on blur.
 *
 * The app autosaves per field rather than on an explicit save, so `onCommit`
 * writes straight to SQLite. Keeping the draft local means a re-render from
 * that write cannot yank characters out from under the keyboard.
 */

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
  style?: ViewStyle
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
  const [draft, setDraft] = useState(value)
  const [focused, setFocused] = useState(false)
  const [adopted, setAdopted] = useState(value)

  // Adopt external changes (a voice fill, a reset) but never while typing.
  // Adjusted during render rather than in an effect, so the field never paints
  // a stale value first — see react.dev "adjusting state when a prop changes".
  if (value !== adopted && !focused) {
    setAdopted(value)
    setDraft(value)
  }

  return (
    <View style={[styles.container, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        value={draft}
        onChangeText={(next) => {
          setDraft(next)
          onChangeText?.(next)
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false)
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
        style={[
          styles.input,
          multiline && styles.multiline,
          fromVoice && styles.fromVoice,
          focused && styles.focused,
        ]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  label: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    color: colors.textMuted,
  },
  input: {
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: fontSize.bodyLarge,
    color: colors.text,
    backgroundColor: colors.background,
  },
  multiline: {
    minHeight: MIN_TOUCH_TARGET * 1.6,
    textAlignVertical: 'top',
  },
  focused: {
    borderColor: colors.primary,
  },
  fromVoice: {
    backgroundColor: colors.voiceTint,
    borderColor: colors.accent,
  },
})
