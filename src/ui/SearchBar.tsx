import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, TextInput, View } from 'react-native'
import { useTheme } from './ThemeProvider'
import { PressableScale } from './motion'
import { fontFamily, fontSize, radius, spacing } from './tokens'

/**
 * One search field for the whole app.
 *
 * Replaces a reused `TextField`, which was built for forms: a tall bordered
 * box with a floating label, which is right for entering an address and wrong
 * for a search that should feel like part of the list it filters.
 *
 * The clear button appears only once there is something to clear. A permanent
 * one is a control that does nothing most of the time, and on a field this
 * size that is most of the field's right-hand side.
 */
export function SearchBar({
  value,
  onChange,
  placeholder,
  onSubmit,
}: {
  value: string
  onChange: (next: string) => void
  placeholder: string
  onSubmit?: (value: string) => void
}) {
  const { colors } = useTheme()

  return (
    <View style={[styles.wrap, { backgroundColor: colors.fill }]}>
      <Ionicons name="search" size={18} color={colors.textMuted} />

      <TextInput
        value={value}
        onChangeText={onChange}
        onSubmitEditing={(event) => onSubmit?.(event.nativeEvent.text)}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="never"
        accessibilityLabel={placeholder}
        style={[styles.input, { color: colors.text }]}
      />

      {value.length > 0 ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          onPress={() => onChange('')}
          scaleTo={0.9}
          style={styles.clear}
        >
          <Ionicons name="close-circle" size={18} color={colors.textMuted} />
        </PressableScale>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  input: {
    flex: 1,
    fontFamily: fontFamily.displayMedium,
    fontSize: fontSize.body,
    paddingVertical: spacing.sm,
  },
  // A 44pt target inside a 48pt bar: the icon is small but the reach is not.
  clear: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
})
