import { daysOverdue, dueDateFor, dueLabel, isOverdue } from '@/domain/due'

/**
 * Due dates decide whether the app tells someone their customer is late, so
 * every case here is a boundary rather than a happy path. Getting "overdue"
 * wrong in either direction is costly: too eager and the app accuses a
 * customer who still has hours to pay, too slow and it hides money the
 * tradesperson should be chasing.
 */

const iso = (d: Date) => d.toISOString()

describe('dueDateFor', () => {
  it('lands at the end of the due day, not the moment of issue', () => {
    // Issued midday on the 1st with 14-day terms: the customer has all of the
    // 15th. The stored value is the first instant of the 16th.
    const due = dueDateFor(new Date(2026, 8, 1, 12, 30), 14)
    expect(due).toEqual(new Date(2026, 8, 16))
  })

  it('ignores the time of day the invoice happened to be raised', () => {
    const early = dueDateFor(new Date(2026, 8, 1, 0, 5), 7)
    const late = dueDateFor(new Date(2026, 8, 1, 23, 55), 7)
    expect(early).toEqual(late)
  })

  it('crosses a month and a year boundary', () => {
    expect(dueDateFor(new Date(2026, 8, 25), 10)).toEqual(new Date(2026, 9, 6))
    expect(dueDateFor(new Date(2026, 11, 28), 7)).toEqual(new Date(2027, 0, 5))
  })

  it('returns null when no terms are set, so nothing is ever late', () => {
    // A trader who has promised nothing cannot have a customer break it.
    expect(dueDateFor(new Date(2026, 8, 1), 0)).toBeNull()
    expect(dueDateFor(new Date(2026, 8, 1), -5)).toBeNull()
    expect(dueDateFor(new Date(2026, 8, 1), Number.NaN)).toBeNull()
  })
})

describe('isOverdue', () => {
  const due = iso(new Date(2026, 8, 16)) // first instant after the due day

  it('is not overdue on the due day itself, even late in the evening', () => {
    expect(isOverdue(due, null, new Date(2026, 8, 15, 23, 59))).toBe(false)
  })

  it('is overdue from the first instant of the next day', () => {
    expect(isOverdue(due, null, new Date(2026, 8, 16, 0, 0))).toBe(true)
  })

  it('is never overdue once paid, however late it was settled', () => {
    // The status describes what is outstanding now, not how the customer
    // behaved getting there.
    expect(isOverdue(due, iso(new Date(2026, 9, 1)), new Date(2026, 10, 1))).toBe(false)
  })

  it('is never overdue without a due date', () => {
    expect(isOverdue(null, null, new Date(2030, 0, 1))).toBe(false)
  })

  it('treats an unparseable date as no date rather than as overdue', () => {
    expect(isOverdue('not a date', null, new Date(2030, 0, 1))).toBe(false)
  })
})

describe('daysOverdue', () => {
  const due = iso(new Date(2026, 8, 16))

  it('is zero before and on the due day', () => {
    expect(daysOverdue(due, null, new Date(2026, 8, 15, 18, 0))).toBe(0)
  })

  it('counts the first late day as one, not zero', () => {
    expect(daysOverdue(due, null, new Date(2026, 8, 16, 9, 0))).toBe(1)
  })

  it('counts whole days after that', () => {
    expect(daysOverdue(due, null, new Date(2026, 8, 20))).toBe(5)
  })
})

describe('dueLabel', () => {
  const due = iso(new Date(2026, 8, 16))

  it('counts down to the deadline', () => {
    expect(dueLabel(due, null, new Date(2026, 8, 10))).toBe('Due in 5 days')
    expect(dueLabel(due, null, new Date(2026, 8, 14))).toBe('Due tomorrow')
    expect(dueLabel(due, null, new Date(2026, 8, 15))).toBe('Due today')
  })

  it('counts up once it is late, and says so in plain words', () => {
    expect(dueLabel(due, null, new Date(2026, 8, 16))).toBe('1 day overdue')
    expect(dueLabel(due, null, new Date(2026, 8, 19))).toBe('4 days overdue')
  })

  it('says nothing for a paid invoice or one with no due date', () => {
    expect(dueLabel(due, iso(new Date(2026, 8, 12)), new Date(2026, 8, 20))).toBeNull()
    expect(dueLabel(null, null, new Date(2026, 8, 20))).toBeNull()
  })
})
