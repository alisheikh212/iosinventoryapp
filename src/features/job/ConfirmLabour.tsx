import { useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { formatHours, formatMoney, parseHoursToCenti, parseMoneyToMinor } from '@/domain/money'
import type { DecimalSeparator } from '@/domain/money'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/TextField'
import { useTheme } from '@/ui/ThemeProvider'
import { fontFamily, fontSize, radius, spacing, tabularNumbers } from '@/ui/tokens'

/**
 * Confirms the labour hours and rate heard in a voice note.
 *
 * Voice proposes these two figures; nothing else in the app lets it write a
 * number that becomes money. This dialog is the entire reason that is safe, so
 * it is built around one idea: **a figure must not be able to reach an invoice
 * without someone having looked at it.**
 *
 * Which drives every choice here:
 *
 *   - It is modal and cannot be dismissed by tapping outside. A sheet that
 *     closes when a dirty thumb brushes the screen is a sheet that applies
 *     numbers nobody read — the exact silence this replaces.
 *   - Both figures are editable in place, because the common case is not
 *     "wrong, discard" but "nearly right, fix the rate".
 *   - The total those two figures produce is shown and updates live. Hours and
 *     a rate are abstract; "£187.50" is the thing the customer will query, and
 *     a mistyped rate is far easier to catch there.
 *   - The dismissive action is "Leave blank", not "Cancel". It says what will
 *     happen rather than asking the user to infer it.
 *   - The values pass through the same `parseMoneyToMinor` and
 *     `parseHoursToCenti` the manual fields use. Voice gets no special numeric
 *     path, so it cannot acquire a rounding bug of its own.
 */

type Props = {
  /** Decimal hours as heard, e.g. 2.5. Null when the note did not say. */
  heardHours: number | null
  /** Per-hour amount in major units as heard, e.g. 75. */
  heardRate: number | null
  currencyCode: string
  decimalSeparator: DecimalSeparator
  onConfirm: (values: { hoursCenti: number | null; rateMinor: number | null }) => void
  onSkip: () => void
}

export function ConfirmLabour({
  heardHours,
  heardRate,
  currencyCode,
  decimalSeparator,
  onConfirm,
  onSkip,
}: Props) {
  const { colors, elevation } = useTheme()
  // Seeded once, at mount. The caller mounts this only while there is
  // something to confirm and gives it a fresh key per extraction, so a second
  // voice note can never show the figures from the first — and there is no
  // state-syncing effect to cascade renders on every keystroke.
  const [hours, setHours] = useState(() => (heardHours === null ? '' : String(heardHours)))
  const [rate, setRate] = useState(() => (heardRate === null ? '' : String(heardRate)))

  const hoursCenti = parseHoursToCenti(hours)
  const rateMinor = parseMoneyToMinor(rate, currencyCode, decimalSeparator)
  const totalMinor =
    hoursCenti !== null && rateMinor !== null
      ? Math.round((hoursCenti * rateMinor) / 100)
      : null

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onSkip}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }, elevation(3)]}>
          <Text style={[styles.title, { color: colors.text }]}>Check the labour</Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            This is what your voice note sounded like. Numbers are the one thing worth
            reading twice — change anything that is not right.
          </Text>

          <TextField
            label="Hours worked"
            value={hours}
            onCommit={setHours}
            onChangeText={setHours}
            keyboardType="decimal-pad"
            placeholder="0"
          />
          <TextField
            label={`Rate per hour (${currencyCode})`}
            value={rate}
            onCommit={setRate}
            onChangeText={setRate}
            keyboardType="decimal-pad"
            placeholder="0.00"
          />

          <View style={[styles.totalRow, { backgroundColor: colors.fill }]}>
            <Text style={[styles.totalLabel, { color: colors.textMuted }]}>Labour total</Text>
            <Text style={[styles.totalValue, { color: colors.text }]}>
              {totalMinor === null ? '—' : formatMoney(totalMinor, currencyCode)}
            </Text>
          </View>
          {hoursCenti !== null && rateMinor !== null ? (
            <Text style={[styles.sum, { color: colors.textMuted }]}>
              {formatHours(hoursCenti)} × {formatMoney(rateMinor, currencyCode)}
            </Text>
          ) : null}

          <Button label="Use these" onPress={() => onConfirm({ hoursCenti, rateMinor })} />
          <Pressable accessibilityRole="button" onPress={onSkip} style={styles.skip}>
            <Text style={[styles.skipText, { color: colors.textMuted }]}>
              Leave blank — I&apos;ll type it myself
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 11, 16, 0.55)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  sheet: { borderRadius: radius.lg, padding: spacing.xl, gap: spacing.lg },
  title: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.title,
    letterSpacing: -0.4,
  },
  body: { fontSize: fontSize.body, lineHeight: 24 },

  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  totalLabel: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  totalValue: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.title,
    letterSpacing: -0.4,
    ...tabularNumbers,
  },
  sum: { fontSize: fontSize.body, textAlign: 'right', marginTop: -spacing.sm, ...tabularNumbers },

  skip: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  skipText: { fontFamily: fontFamily.displaySemi, fontSize: fontSize.body },
})
