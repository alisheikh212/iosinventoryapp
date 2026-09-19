import { parseLocally } from '@/voice/parseLocal'
import {
  containsDuration,
  containsMoney,
  sanitise,
  type ExtractResult,
} from '@/voice/sanitise'

/**
 * The contract every extraction implementation must satisfy, whichever side of
 * the seam it sits on.
 *
 * Production is expected to move from local parsing to the Claude Worker. This
 * suite is what makes that switch safe: it asserts the invariants the rest of
 * the app depends on, independently of *how* the fields were produced. Run it
 * against both implementations and the switch cannot change behaviour in a way
 * that matters.
 *
 * The remote path is covered by running its output through the same `sanitise`
 * the seam applies to it, so the guarantees below hold for it too.
 */

type Extractor = (input: {
  transcript: string
  regionCode: string
  knownCustomers: string[]
  knownVehicles: string[]
}) => ExtractResult

const local: Extractor = (input) => sanitise(parseLocally(input))

/**
 * Stands in for the Worker: an arbitrary model response, passed through the
 * same validation the seam applies. It deliberately misbehaves — returning a
 * price, an hour count and an implausible year — because that is exactly what
 * the contract has to survive.
 */
const remoteLike: Extractor = () =>
  sanitise({
    customerName: '  John Smith  ',
    vehicle: { year: 3050, make: 'Ford', model: 'F-150', plate: 'ab18 xyz' },
    mileage: -5,
    labourHours: null,
  labourRate: null,
  workItems: ['Front brake pads for £89', 'Oil change took 2 hours', '   '],
  })

const IMPLEMENTATIONS: Array<[string, Extractor]> = [
  ['local parser', local],
  ['remote (sanitised model output)', remoteLike],
]

describe.each(IMPLEMENTATIONS)('extraction contract — %s', (_name, extract) => {
  const input = {
    transcript: 'John Smith, Ford F-150, front brake pads for £89 and oil change took 2 hours',
    regionCode: 'GB',
    knownCustomers: ['John Smith'],
    knownVehicles: ['2018 Ford F-150'],
  }

  it('never returns money in a work item', () => {
    const joined = extract(input).workItems.join(' ')
    expect(joined).not.toMatch(/[£$€]/)
    expect(joined).not.toMatch(/\b\d+\s*(?:pounds|dollars|euros|quid)\b/i)
  })

  it('never returns an hour count in a work item', () => {
    expect(extract(input).workItems.join(' ')).not.toMatch(/\b\d+\s*(?:hours?|hrs?|minutes?)\b/i)
  })

  it('exposes labour only as the two fields the app knows to confirm', () => {
    // The shape is the structural half of the guarantee. Labour may appear,
    // but only as these two named fields — never as a total, a parts cost or
    // anything else that could be written somewhere without review.
    const result = extract(input) as Record<string, unknown>
    expect(Object.keys(result).sort()).toEqual([
      'customerName',
      'labourHours',
      'labourRate',
      'mileage',
      'vehicle',
      'workItems',
    ])
  })

  it('never puts a price or a duration in a work item', () => {
    // Unchanged and non-negotiable: a figure inside prose reaches the invoice
    // without passing the confirmation dialog.
    for (const item of extract(input).workItems) {
      expect(containsMoney(item)).toBe(false)
      expect(containsDuration(item)).toBe(false)
    }
  })

  it('returns a plausible year or null, never a raw model value', () => {
    const { year } = extract(input).vehicle
    if (year !== null) {
      expect(year).toBeGreaterThanOrEqual(1900)
      expect(year).toBeLessThanOrEqual(new Date().getFullYear() + 1)
    }
  })

  it('returns a plausible mileage or null', () => {
    const { mileage } = extract(input)
    if (mileage !== null) {
      expect(mileage).toBeGreaterThanOrEqual(0)
      expect(Number.isInteger(mileage)).toBe(true)
    }
  })

  it('uppercases any plate it returns', () => {
    const { plate } = extract(input).vehicle
    if (plate !== null) expect(plate).toBe(plate.toUpperCase())
  })

  it('returns trimmed, non-empty work items', () => {
    for (const item of extract(input).workItems) {
      expect(item).toBe(item.trim())
      expect(item.length).toBeGreaterThan(0)
    }
  })

  it('returns null rather than an empty string for absent fields', () => {
    const result = extract({ ...input, transcript: '', knownCustomers: [], knownVehicles: [] })
    expect(result.customerName === null || result.customerName.length > 0).toBe(true)
    for (const value of Object.values(result.vehicle)) {
      expect(value === null || value !== '').toBe(true)
    }
  })
})
