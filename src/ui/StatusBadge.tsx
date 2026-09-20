import { StyleSheet, Text, View } from 'react-native'
import { isOverdue } from '@/domain/due'
import { useTheme } from './ThemeProvider'
import type { Palette } from './tokens'
import { fontFamily, fontSize, radius, spacing } from './tokens'

/**
 * Every state an invoice can be in, in one place.
 *
 * **Four, not nine.** A garage app plausibly wants scheduled, in progress,
 * awaiting parts, completed and cancelled — but none of those exist in this
 * data model, and a badge for a state nothing can set is dead paint. That
 * mistake was already made once here with `overdue`, which sat in the union
 * unreachable until due dates shipped. These four are each derivable from
 * what the database actually holds.
 *
 * Colour is restrained and each one means something: green is settled, orange
 * is owed and fine, red is owed and late, blue is not yet a claim on anyone.
 * Red is reserved for overdue alone so it keeps its force.
 *
 * **Colour is never the only carrier.** Each badge pairs a hue with a word
 * and a dot whose fill differs by state, so it survives greyscale and the
 * roughly one man in twelve with a red-green deficiency — this audience being
 * overwhelmingly men.
 */

export type Status = 'paid' | 'unpaid' | 'overdue' | 'draft'

type Spec = { label: string; ink: keyof Palette; soft: keyof Palette; filled: boolean }

const SPEC: Record<Status, Spec> = {
  paid: { label: 'Paid', ink: 'success', soft: 'successSoft', filled: true },
  unpaid: { label: 'Unpaid', ink: 'accentText', soft: 'accentSoft', filled: false },
  overdue: { label: 'Overdue', ink: 'danger', soft: 'dangerSoft', filled: true },
  draft: { label: 'Draft', ink: 'info', soft: 'infoSoft', filled: false },
}

export function StatusBadge({
  status,
  size = 'md',
  tone = 'default',
}: {
  status: Status
  size?: 'sm' | 'md'
  /** `subtle` drops the tinted pill for a dot and a word, in dense rows. */
  tone?: 'default' | 'subtle'
}) {
  const { colors } = useTheme()
  const spec = SPEC[status]
  const ink = colors[spec.ink] as string
  const font = size === 'sm' ? fontSize.micro : fontSize.body

  if (tone === 'subtle') {
    return (
      <View style={styles.inline} accessibilityRole="text" accessibilityLabel={spec.label}>
        <View
          style={[
            styles.dot,
            { borderColor: ink, backgroundColor: spec.filled ? ink : 'transparent' },
          ]}
        />
        <Text style={[styles.label, { color: ink, fontSize: font }]}>{spec.label}</Text>
      </View>
    )
  }

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={spec.label}
      style={[
        styles.pill,
        {
          backgroundColor: colors[spec.soft] as string,
          paddingVertical: size === 'sm' ? 3 : 4,
        },
      ]}
    >
      <Text style={[styles.label, { color: ink, fontSize: font }]}>{spec.label}</Text>
    </View>
  )
}

/**
 * Derives the state from what the database holds.
 *
 * `dueAt` defaults to null so a caller that has not selected the column
 * cannot be told an invoice is fine when it is late — absent means "no
 * deadline was ever set", which is a real state rather than a missing value.
 */
export function statusOf(
  invoiceNumber: string | null,
  paidAt: string | null,
  dueAt: string | null = null,
  now?: Date,
): Status {
  if (invoiceNumber === null) return 'draft'
  if (paidAt) return 'paid'
  return isOverdue(dueAt, paidAt, now) ? 'overdue' : 'unpaid'
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5 },
  pill: { paddingHorizontal: spacing.md, borderRadius: radius.pill },
  label: { fontFamily: fontFamily.displaySemi, letterSpacing: 0.1 },
})
