import DateTimePicker from '@react-native-community/datetimepicker'
import { useState } from 'react'
import { Platform, StyleSheet, Text, View } from 'react-native'
import { useTheme } from './ThemeProvider'
import { PressableScale } from './motion'
import * as haptics from './haptics'
import { fontFamily, fontSize, radius, spacing } from './tokens'

/**
 * A date, shown as a row and changed with the system picker.
 *
 * The job date was previously set once when the draft was created and could
 * never be changed — which is wrong for the commonest case there is: the work
 * happened on a driveway on Friday and gets written up on Monday. Without
 * this, every late-logged job carried the wrong date onto its invoice.
 *
 * The system picker rather than a hand-rolled one, so it inherits the
 * calendar the user already knows, their locale's week start, Dynamic Type
 * and VoiceOver. It is also the only way to get the iOS wheel and inline
 * calendar right.
 *
 * **The future is allowed but not encouraged.** A job can legitimately be
 * dated ahead — booked work, or a note written the night before — so this
 * does not block it. The lists say "dated ahead" when it happens, which is
 * the honest treatment: visible, not forbidden.
 */
export function DateField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string
  value: Date
  onChange: (next: Date) => void
  hint?: string
}) {
  const { colors } = useTheme()
  const [open, setOpen] = useState(false)

  const formatted = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: value.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  }).format(value)

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>

      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${formatted}. Change`}
        onPress={() => {
          haptics.selection()
          setOpen((current) => !current)
        }}
        scaleTo={0.99}
        style={[
          styles.field,
          { backgroundColor: colors.fill, borderColor: open ? colors.accent : colors.border },
        ]}
      >
        <Text style={[styles.value, { color: colors.text }]}>{formatted}</Text>
        <Text style={[styles.change, { color: colors.accentText }]}>
          {open ? 'Done' : 'Change'}
        </Text>
      </PressableScale>

      {open ? (
        <View style={styles.picker}>
          <DateTimePicker
            value={value}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            accentColor={colors.accent}
            themeVariant={colors.canvas === '#0A0A0C' ? 'dark' : 'light'}
            onChange={(event, next) => {
              // Android fires once and dismisses itself; iOS fires per change
              // and stays open until the row is tapped again.
              if (Platform.OS !== 'ios') setOpen(false)
              if (event.type === 'dismissed' || !next) return
              onChange(next)
            }}
          />
        </View>
      ) : null}

      {hint ? <Text style={[styles.hint, { color: colors.textMuted }]}>{hint}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  label: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 0.3,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  value: { fontFamily: fontFamily.displayMedium, fontSize: fontSize.bodyLarge },
  change: { fontFamily: fontFamily.displaySemi, fontSize: fontSize.body },
  picker: { borderRadius: radius.md, overflow: 'hidden' },
  hint: { fontSize: fontSize.body, lineHeight: 22 },
})
