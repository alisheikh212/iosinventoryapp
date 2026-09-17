import {
  bucketEnd,
  bucketStart,
  buildBuckets,
  daysBetween,
  spanLabel,
  startOfWeek,
  stepBack,
  windowStart,
  type InvoiceFact,
} from '@/domain/earnings'

/**
 * Period maths for the Earnings screen.
 *
 * Every case here is a date trap rather than a happy path, because a chart
 * cannot show you that it silently dropped an invoice — it just draws a
 * slightly lower bar, and nobody notices until an accountant does.
 */

const fact = (issuedAt: string, totalMinor: number, paid = false): InvoiceFact => ({
  issuedAt,
  totalMinor,
  paid,
})

describe('week boundaries', () => {
  it('starts weeks on Monday, not Sunday', () => {
    // 2026-03-18 is a Wednesday.
    expect(startOfWeek(new Date(2026, 2, 18)).getDay()).toBe(1)
    expect(startOfWeek(new Date(2026, 2, 18)).getDate()).toBe(16)
  })

  it('treats Sunday as the end of its week, not the start of the next', () => {
    // 2026-03-22 is a Sunday; its week began Monday the 16th.
    expect(startOfWeek(new Date(2026, 2, 22)).getDate()).toBe(16)
  })

  it('treats Monday as already being the start', () => {
    expect(startOfWeek(new Date(2026, 2, 16)).getDate()).toBe(16)
  })
})

describe('stepping back by month', () => {
  it('does not skip February when stepping back from a 31-day month', () => {
    // The classic bug: setMonth(-1) on 31 March lands on 3 March, because
    // February has no 31st. Normalising to the 1st first is what avoids it.
    const march = bucketStart(new Date(2026, 2, 31), 'month')
    const previous = stepBack(march, 'month', 1)

    expect(previous.getMonth()).toBe(1)
    expect(previous.getFullYear()).toBe(2026)
    expect(previous.getDate()).toBe(1)
  })

  it('crosses a year boundary', () => {
    const january = bucketStart(new Date(2026, 0, 15), 'month')
    const twoBack = stepBack(january, 'month', 2)

    expect(twoBack.getFullYear()).toBe(2025)
    expect(twoBack.getMonth()).toBe(10)
  })

  it('steps back whole weeks across a month end', () => {
    const week = stepBack(startOfWeek(new Date(2026, 2, 2)), 'week', 1)
    expect(week.getMonth()).toBe(1)
    expect(week.getDate()).toBe(23)
  })
})

describe('buildBuckets', () => {
  const now = new Date(2026, 2, 18) // Wednesday 18 March 2026

  it('returns one bucket per period, oldest first', () => {
    const buckets = buildBuckets([], 'month', 6, now)

    expect(buckets).toHaveLength(6)
    expect(buckets[0].start.getMonth()).toBe(9) // October 2025
    expect(buckets[0].start.getFullYear()).toBe(2025)
    expect(buckets[5].start.getMonth()).toBe(2) // March 2026
  })

  it('keeps empty periods rather than collapsing them', () => {
    // A quiet month is information. Dropping it would draw a chart that
    // flatters a slow period into looking continuous.
    const buckets = buildBuckets([fact(new Date(2026, 2, 5).toISOString(), 10_000)], 'month', 3, now)

    expect(buckets).toHaveLength(3)
    expect(buckets[0].invoicedMinor).toBe(0)
    expect(buckets[1].invoicedMinor).toBe(0)
    expect(buckets[2].invoicedMinor).toBe(10_000)
  })

  it('separates invoiced from actually paid', () => {
    const buckets = buildBuckets(
      [
        fact(new Date(2026, 2, 3).toISOString(), 50_000, true),
        fact(new Date(2026, 2, 9).toISOString(), 30_000, false),
      ],
      'month',
      1,
      now,
    )

    expect(buckets[0].invoicedMinor).toBe(80_000)
    expect(buckets[0].paidMinor).toBe(50_000)
    expect(buckets[0].invoiceCount).toBe(2)
  })

  it('counts an invoice issued on the first instant of a period', () => {
    const buckets = buildBuckets([fact(new Date(2026, 2, 1).toISOString(), 12_345)], 'month', 1, now)
    expect(buckets[0].invoicedMinor).toBe(12_345)
  })

  it('counts an invoice issued late on the last day of a period', () => {
    const lastMoment = new Date(2026, 1, 28, 23, 45)
    const buckets = buildBuckets([fact(lastMoment.toISOString(), 9_900)], 'month', 2, now)

    expect(buckets[0].invoicedMinor).toBe(9_900) // February
    expect(buckets[1].invoicedMinor).toBe(0) // March
  })

  it('ignores invoices outside the window rather than folding them into the edge', () => {
    const buckets = buildBuckets(
      [fact(new Date(2025, 0, 1).toISOString(), 99_999)],
      'month',
      3,
      now,
    )
    expect(buckets.reduce((sum, bucket) => sum + bucket.invoicedMinor, 0)).toBe(0)
  })

  it('buckets a Sunday job into the week that began the previous Monday', () => {
    const sunday = new Date(2026, 2, 15) // Sunday
    const buckets = buildBuckets([fact(sunday.toISOString(), 20_000)], 'week', 2, now)

    expect(buckets[0].invoicedMinor).toBe(20_000)
    expect(buckets[1].invoicedMinor).toBe(0)
  })

  it('keeps money in integer minor units throughout', () => {
    const buckets = buildBuckets(
      [fact(new Date(2026, 2, 4).toISOString(), 3_333), fact(new Date(2026, 2, 5).toISOString(), 3_333)],
      'month',
      1,
      now,
    )
    expect(Number.isInteger(buckets[0].invoicedMinor)).toBe(true)
    expect(buckets[0].invoicedMinor).toBe(6_666)
  })
})

describe('windowStart', () => {
  it('matches the first bucket the chart will draw', () => {
    const now = new Date(2026, 2, 18)
    const buckets = buildBuckets([], 'month', 6, now)

    expect(windowStart('month', 6, now).getTime()).toBe(buckets[0].start.getTime())
  })
})

describe('bucketEnd', () => {
  it('runs to the first of next month, so an invoice dated later this month counts', () => {
    expect(bucketEnd(new Date(2026, 8, 17), 'month')).toEqual(new Date(2026, 9, 1))
  })

  it('rolls over the year end', () => {
    expect(bucketEnd(new Date(2026, 11, 3), 'month')).toEqual(new Date(2027, 0, 1))
  })

  it('runs to the following Monday for a week', () => {
    // Thursday 17 September 2026 sits in the week starting Monday the 14th.
    expect(bucketEnd(new Date(2026, 8, 17), 'week')).toEqual(new Date(2026, 8, 21))
  })
})

describe('daysBetween', () => {
  it('counts whole calendar days, not elapsed hours', () => {
    // Issued late last night, checked early this morning: one day, not zero.
    expect(daysBetween(new Date(2026, 2, 17, 23, 30), new Date(2026, 2, 18, 7, 0))).toBe(1)
  })

  it('is zero for the same day', () => {
    expect(daysBetween(new Date(2026, 2, 18, 8, 0), new Date(2026, 2, 18, 20, 0))).toBe(0)
  })

  it('goes negative for an invoice dated in the future', () => {
    // It used to clamp at zero, which rendered a forward-dated invoice as
    // "sent today" and hid a mistyped issue date from the one person who could
    // still correct it.
    expect(daysBetween(new Date(2026, 3, 1), new Date(2026, 2, 18))).toBe(-14)
  })

  it('counts across a month boundary', () => {
    expect(daysBetween(new Date(2026, 1, 26), new Date(2026, 2, 3))).toBe(5)
  })
})

describe('axis labels', () => {
  it('drops the month from a weekly label so eight of them fit', () => {
    // Eight weekly bars leave ~40pt each, and "12 Mar" at the minimum 17pt
    // body size does not fit — the axis rendered "Au...", "Au...", "Se...".
    const buckets = buildBuckets([], 'week', 8, new Date(2026, 2, 18))

    expect(buckets.every((bucket) => /^\d+$/.test(bucket.axisLabel))).toBe(true)
    expect(buckets[7].label).toMatch(/Mar/)
  })

  it('keeps the month name on a monthly axis, which is short enough', () => {
    const buckets = buildBuckets([], 'month', 6, new Date(2026, 2, 18))
    expect(buckets[5].axisLabel).toBe(buckets[5].label)
  })

  it('states the span, which is what makes a bare day number readable', () => {
    const buckets = buildBuckets([], 'week', 8, new Date(2026, 2, 18))
    // The bare numbers on the axis mean nothing without this.
    expect(spanLabel(buckets)).toMatch(/–/)
  })

  it('does not print a range when the window is one period', () => {
    const buckets = buildBuckets([], 'month', 1, new Date(2026, 2, 18))
    expect(spanLabel(buckets)).not.toContain('–')
  })

  it('names the year on both ends when the window crosses one', () => {
    const buckets = buildBuckets([], 'month', 6, new Date(2026, 1, 15))
    expect(spanLabel(buckets)).toContain('2025')
  })
})
