import { useState } from 'react'
import { StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native'
import {
  formatMoneyForInput,
  parseHoursToCenti,
  parseMoneyToMinor,
  type DecimalSeparator,
} from '@/domain/money'
import { colors, fontSize, fontWeight, MIN_TOUCH_TARGET, radius, spacing } from './theme'

/**
 * Numeric entry that never lets a float reach the database.
 *
 * The field holds raw text while the user is typing — reformatting mid-keystroke
 * fights the user — and commits an integer on blur. Unparseable input leaves the
 * stored value untouched rather than silently writing a zero.
 */

type MoneyProps = {
  label: string
  valueMinor: number
  currencyCode: string
  decimalSeparator?: DecimalSeparator
  onCommitMinor: (minor: number) => void
  placeholder?: string
  style?: ViewStyle
  prefix?: string
}

export function MoneyField({
  label,
  valueMinor,
  currencyCode,
  decimalSeparator = '.',
  onCommitMinor,
  placeholder = '0.00',
  style,
  prefix,
}: MoneyProps) {
  const [text, setText] = useState(() => displayValue(valueMinor, currencyCode))
  const [focused, setFocused] = useState(false)
  const [adopted, setAdopted] = useState(valueMinor)

  // Adopt changes made elsewhere (voice, a reset) but never mid-keystroke.
  if (valueMinor !== adopted && !focused) {
    setAdopted(valueMinor)
    setText(displayValue(valueMinor, currencyCode))
  }

  return (
    <View style={[styles.container, style]}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputRow, focused && styles.focused]}>
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          value={text}
          onChangeText={setText}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false)
            const parsed = parseMoneyToMinor(text, currencyCode, decimalSeparator)
            if (parsed === null) {
              setText(displayValue(valueMinor, currencyCode))
              return
            }
            onCommitMinor(parsed)
            setText(displayValue(parsed, currencyCode))
          }}
          placeholder={placeholder}
          placeholderTextColor={colors.borderStrong}
          keyboardType="decimal-pad"
          accessibilityLabel={label}
          style={styles.input}
        />
      </View>
    </View>
  )
}

type HoursProps = {
  label: string
  valueCenti: number
  onCommitCenti: (centi: number) => void
  style?: ViewStyle
}

export function HoursField({ label, valueCenti, onCommitCenti, style }: HoursProps) {
  const [text, setText] = useState(() => displayHours(valueCenti))
  const [focused, setFocused] = useState(false)
  const [adopted, setAdopted] = useState(valueCenti)

  if (valueCenti !== adopted && !focused) {
    setAdopted(valueCenti)
    setText(displayHours(valueCenti))
  }

  return (
    <View style={[styles.container, style]}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputRow, focused && styles.focused]}>
        <TextInput
          value={text}
          onChangeText={setText}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false)
            const parsed = parseHoursToCenti(text)
            if (parsed === null) {
              setText(displayHours(valueCenti))
              return
            }
            onCommitCenti(parsed)
            setText(displayHours(parsed))
          }}
          placeholder="0"
          placeholderTextColor={colors.borderStrong}
          keyboardType="decimal-pad"
          accessibilityLabel={label}
          style={styles.input}
        />
      </View>
    </View>
  )
}

function displayValue(minor: number, currencyCode: string): string {
  return minor === 0 ? '' : formatMoneyForInput(minor, currencyCode)
}

function displayHours(centi: number): string {
  return centi === 0 ? '' : String(centi / 100)
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
    flex: 1,
  },
  label: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    color: colors.textMuted,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.background,
  },
  focused: {
    borderColor: colors.primary,
  },
  prefix: {
    fontSize: fontSize.bodyLarge,
    color: colors.textMuted,
    marginRight: spacing.xs,
  },
  input: {
    flex: 1,
    paddingVertical: spacing.md,
    fontSize: fontSize.bodyLarge,
    color: colors.text,
  },
})
