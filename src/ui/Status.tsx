import { StyleSheet, Text, View } from 'react-native'
import { isOverdue } from '@/domain/due'
import { useTheme } from './ThemeProvider'
import type { Palette } from './tokens'
import { fontFamily, fontSize, radius, spacing } from './tokens'

/**
 * The single source of truth for what a job or invoice's state looks like.
 *
 * Statuses used to be assembled inline on each screen, which is how "unpaid"
 * ended up as an orange pill in one place and orange text in another. One
 * definition, two presentations.
 *
 * Every status carries **colour, a word, and a shape** together. Colour alone
 * fails for the roughly one man in twelve with a red-green deficiency, and
 * this audience is overwhelmingly men — so the word is never optional and the
 * dot is filled for settled states and hollow for open ones. A screenshot in
 * greyscale still reads correctly.
 */

export type Status = 'paid' | 'unpaid' | 'overdue' | 'draft'

type Spec = { label: string; colour: keyof Palette; soft: keyof Palette; filled: boolean }

const SPEC: Record<Status, Spec> = {
  // Settled: filled dot, green. The only state that is finished.
  paid: { label: 'Paid', colour: 'success', soft: 'successSoft', filled: true },
  // Open and fine: hollow dot in the brand orange.
  unpaid: { label: 'Unpaid', colour: 'accentText', soft: 'accentSoft', filled: false },
  // Open and late: red is reserved for this, so it keeps its force.
  overdue: { label: 'Overdue', colour: 'danger', soft: 'dangerSoft', filled: true },
  // Not yet a claim on anyone. Blue, because a draft is neither good nor bad
  // and borrowing a status colour would imply a judgement it has not earned.
  draft: { label: 'Draft', colour: 'info', soft: 'infoSoft', filled: false },
}

/** Inline: a dot and a word, no container. For dense list rows. */
export function StatusText({ status }: { status: Status }) {
  const { colors } = useTheme()
  const spec = SPEC[status]
  const colour = colors[spec.colour] as string

  return (
    <View style={styles.inline} accessibilityRole="text" accessibilityLabel={spec.label}>
      <View
        style={[
          styles.dot,
          { borderColor: colour, backgroundColor: spec.filled ? colour : 'transparent' },
        ]}
      />
      <Text style={[styles.inlineLabel, { color: colour }]}>{spec.label}</Text>
    </View>
  )
}

/** Tinted pill. For a single prominent status, not for every row in a list. */
export function StatusTag({ status }: { status: Status }) {
  const { colors } = useTheme()
  const spec = SPEC[status]

  return (
    <View style={[styles.tag, { backgroundColor: colors[spec.soft] as string }]}>
      <Text style={[styles.tagLabel, { color: colors[spec.colour] as string }]}>{spec.label}</Text>
    </View>
  )
}

/**
 * Derives the status from what the database actually holds.
 *
 * `dueAt` is optional so callers that genuinely have no due date — a draft,
 * or a list that does not select the column — cannot accidentally be told an
 * invoice is fine when it is late. Absent means "no deadline was ever set",
 * which is a real state, not a missing value.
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
  inlineLabel: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: -0.1,
  },

  tag: {
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  tagLabel: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 0.1,
  },
})
