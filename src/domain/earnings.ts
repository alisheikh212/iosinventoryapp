/**
 * Period maths for the Earnings screen.
 *
 * Pure, and separated from the database for one reason: every bug that hides in
 * this kind of code is a date bug — a month that rolls over from the 31st, a
 * week that spans a clock change, a bucket that silently swallows the invoice
 * on its boundary. Those are cheap to test here and near-impossible to spot on
 * a chart.
 *
 * All arithmetic is in local time. A job finished at 11pm belongs to the day the
 * tradesperson did it, not to tomorrow in UTC.
 */

export type Granularity = 'week' | 'month'

/** The shape the repository supplies — just enough to bucket by. */
export type InvoiceFact = {
  issuedAt: string
  totalMinor: number
  paid: boolean
}

export type RevenueBucket = {
  start: Date
  /** Short axis label: "Mar", or "12 Mar" for weeks. */
  label: string
  /** Everything invoiced in this period, paid or not. */
  invoicedMinor: number
  /** Only what has actually been marked paid. */
  paidMinor: number
  invoiceCount: number
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/** Weeks start Monday — a trade week, not a calendar-app week. */
export function startOfWeek(date: Date): Date {
  const start = startOfDay(date)
  const weekday = (start.getDay() + 6) % 7
  start.setDate(start.getDate() - weekday)
  return start
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

export function bucketStart(date: Date, granularity: Granularity): Date {
  return granularity === 'week' ? startOfWeek(date) : startOfMonth(date)
}

/**
 * Steps a bucket start backwards.
 *
 * Months step via `setMonth` on a day-1 date, never on the original day: going
 * back one month from the 31st of March otherwise lands in March again, because
 * February has no 31st. Always normalise to the bucket start first.
 */
export function stepBack(start: Date, granularity: Granularity, steps: number): Date {
  if (granularity === 'week') {
    const copy = new Date(start)
    copy.setDate(copy.getDate() - steps * 7)
    return copy
  }
  return new Date(start.getFullYear(), start.getMonth() - steps, 1)
}

export function labelFor(date: Date, granularity: Granularity): string {
  return granularity === 'week'
    ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(date)
    : new Intl.DateTimeFormat(undefined, { month: 'short' }).format(date)
}

/** Whole days between two instants, by local calendar day. */
export function daysBetween(from: Date, to: Date): number {
  const DAY_MS = 24 * 60 * 60 * 1000
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS)
}

/**
 * The exclusive end of the period `now` falls in.
 *
 * Windows used to end at *tomorrow*, which quietly dropped any invoice dated
 * forward — writing the job up on Friday and dating it Monday is ordinary, and
 * the issue date is editable. The invoice still counted in "still owed" but
 * vanished from the ledger, so two figures on one screen disagreed about the
 * same money. Ending the window at the end of the current period keeps them
 * describing the same set.
 */
export function bucketEnd(now: Date, granularity: Granularity): Date {
  return stepBack(bucketStart(now, granularity), granularity, -1)
}

/**
 * Splits invoices into equal periods, oldest first.
 *
 * Empty periods are kept deliberately. A quiet fortnight is information, and
 * dropping the gap would draw a chart that flatters a slow month into looking
 * continuous.
 */
export function buildBuckets(
  facts: InvoiceFact[],
  granularity: Granularity,
  periods: number,
  now: Date,
): RevenueBucket[] {
  const currentStart = bucketStart(now, granularity)

  const buckets: RevenueBucket[] = Array.from({ length: periods }, (_, index) => {
    const start = stepBack(currentStart, granularity, periods - 1 - index)
    return {
      start,
      label: labelFor(start, granularity),
      invoicedMinor: 0,
      paidMinor: 0,
      invoiceCount: 0,
    }
  })

  const byStart = new Map(buckets.map((bucket) => [bucket.start.getTime(), bucket]))

  for (const fact of facts) {
    const bucket = byStart.get(bucketStart(new Date(fact.issuedAt), granularity).getTime())
    if (!bucket) continue

    bucket.invoicedMinor += fact.totalMinor
    bucket.invoiceCount += 1
    if (fact.paid) bucket.paidMinor += fact.totalMinor
  }

  return buckets
}

/** The earliest instant the given window covers, for a database query. */
export function windowStart(granularity: Granularity, periods: number, now: Date): Date {
  return stepBack(bucketStart(now, granularity), granularity, periods - 1)
}
