import { startOfDay } from './earnings'

/**
 * Payment due dates, and what makes an invoice late.
 *
 * Pure, and separated from the database for the usual reason: this is date
 * arithmetic about money, and "is this late" is the kind of question that
 * looks trivial until a timezone or a boundary instant is involved.
 *
 * Two decisions shape everything here.
 *
 * **A due date is frozen at finalise, not computed on read.** It is a term the
 * customer was given, printed on a document they hold. Recomputing it from the
 * business's *current* terms would silently move a deadline that has already
 * been communicated — change your terms from 30 days to 7 and every old
 * invoice would lurch into being overdue, which is both wrong and alarming.
 *
 * **No due date means never overdue.** Invoices issued before this existed
 * have none, and a trader who has not set payment terms has not promised the
 * customer anything to be late against. Inferring a deadline that was never
 * stated would invent a debt status out of nothing.
 */

/** A whole day, in milliseconds. */
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * When an invoice issued now falls due, or null when no terms are set.
 *
 * Counted in whole days from the issue date, landing at the *end* of the due
 * day: an invoice due "in 14 days" is not late at nine in the morning on day
 * fourteen. Returned as the first instant of the following day, which is the
 * exclusive boundary the comparison below uses.
 */
export function dueDateFor(issuedAt: Date, termsDays: number): Date | null {
  if (!Number.isFinite(termsDays) || termsDays <= 0) return null

  const due = startOfDay(issuedAt)
  due.setDate(due.getDate() + Math.floor(termsDays) + 1)
  return due
}

/**
 * Whether an unpaid invoice is past its due date.
 *
 * Paid invoices are never overdue, however late they were settled — the
 * status describes what is outstanding now, not how the customer behaved.
 */
export function isOverdue(
  dueAt: string | null,
  paidAt: string | null,
  now = new Date(),
): boolean {
  if (paidAt !== null || dueAt === null) return false

  const due = Date.parse(dueAt)
  return Number.isFinite(due) && now.getTime() >= due
}

/**
 * How late, in whole days, or zero when it is not overdue.
 *
 * Counted from the due day itself rather than from the exclusive boundary, so
 * an invoice that fell due yesterday reads as "1 day", not "0 days" — which is
 * what a person means when they say something is a day late.
 */
export function daysOverdue(
  dueAt: string | null,
  paidAt: string | null,
  now = new Date(),
): number {
  if (!isOverdue(dueAt, paidAt, now)) return 0

  const boundary = Date.parse(dueAt as string)
  return Math.max(1, Math.floor((startOfDay(now).getTime() - boundary) / DAY_MS) + 1)
}

/** "Due in 3 days", "Due today", "3 days overdue" — or null with no due date. */
export function dueLabel(
  dueAt: string | null,
  paidAt: string | null,
  now = new Date(),
): string | null {
  if (dueAt === null) return null
  if (paidAt !== null) return null

  const late = daysOverdue(dueAt, paidAt, now)
  if (late > 0) return late === 1 ? '1 day overdue' : `${late} days overdue`

  // The stored value is the first instant *after* the due day, so the last day
  // on which payment is not late is the day before it.
  const lastDay = startOfDay(new Date(Date.parse(dueAt) - DAY_MS))
  const remaining = Math.round((lastDay.getTime() - startOfDay(now).getTime()) / DAY_MS)

  if (remaining <= 0) return 'Due today'
  if (remaining === 1) return 'Due tomorrow'
  return `Due in ${remaining} days`
}
