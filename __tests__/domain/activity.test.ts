import { groupActivity, timeAgo, type ActivityEvent } from '@/domain/activity'

/**
 * The feed's only job is placing things in time, so the cases that matter are
 * the day boundaries and the ordering.
 */

const at = (iso: string, id = iso): ActivityEvent => ({
  id,
  kind: 'paid',
  at: iso,
  title: 'Paid',
  subtitle: null,
  amountMinor: null,
  jobId: null,
})

const NOW = new Date(2026, 8, 20, 14, 0)

describe('groupActivity', () => {
  it('buckets today, yesterday, then by month', () => {
    const groups = groupActivity(
      [
        at(new Date(2026, 8, 20, 9, 0).toISOString()),
        at(new Date(2026, 8, 19, 22, 0).toISOString()),
        at(new Date(2026, 7, 3).toISOString()),
      ],
      NOW,
    )
    expect(groups.map((g) => g.title)).toEqual(['Today', 'Yesterday', 'August'])
  })

  it('is newest first, across and within groups', () => {
    const groups = groupActivity(
      [
        at(new Date(2026, 8, 20, 8, 0).toISOString(), 'early'),
        at(new Date(2026, 8, 20, 13, 0).toISOString(), 'late'),
      ],
      NOW,
    )
    expect(groups[0].events.map((e) => e.id)).toEqual(['late', 'early'])
  })

  it('counts a minute past midnight as today, not yesterday', () => {
    const groups = groupActivity([at(new Date(2026, 8, 20, 0, 1).toISOString())], NOW)
    expect(groups[0].title).toBe('Today')
  })

  it('counts a minute before midnight as yesterday', () => {
    const groups = groupActivity([at(new Date(2026, 8, 19, 23, 59).toISOString())], NOW)
    expect(groups[0].title).toBe('Yesterday')
  })

  it('names the year once the month is in a different one', () => {
    const groups = groupActivity([at(new Date(2025, 10, 4).toISOString())], NOW)
    expect(groups[0].title).toBe('November 2025')
  })

  it('returns nothing for nothing, rather than an empty group', () => {
    expect(groupActivity([], NOW)).toEqual([])
  })
})

describe('timeAgo', () => {
  it('scales the unit with the distance', () => {
    expect(timeAgo(new Date(2026, 8, 20, 13, 58).toISOString(), NOW)).toBe('2m ago')
    expect(timeAgo(new Date(2026, 8, 20, 11, 0).toISOString(), NOW)).toBe('3h ago')
    expect(timeAgo(new Date(2026, 8, 18, 14, 0).toISOString(), NOW)).toBe('2d ago')
    expect(timeAgo(new Date(2026, 8, 6, 14, 0).toISOString(), NOW)).toBe('2w ago')
  })

  it('says "now" for a future stamp rather than counting backwards', () => {
    // Invoices can be dated ahead, so this is reachable. "-3h ago" is nonsense.
    expect(timeAgo(new Date(2026, 8, 24).toISOString(), NOW)).toBe('now')
  })
})
