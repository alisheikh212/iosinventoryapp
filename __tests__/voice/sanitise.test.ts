import {
  containsDuration,
  containsMoney,
  plausibleMileage,
  plausibleYear,
  sanitise,
  stripAmounts,
  type ExtractResult,
} from '@/voice/sanitise'

/**
 * The voice extractor is instructed never to return money or time. These tests
 * cover what happens when it does anyway — the case that would otherwise put a
 * misheard price on a real customer's invoice (docs/PRD.md §6).
 */

const base: ExtractResult = {
  customerName: 'John Smith',
  vehicle: { year: 2018, make: 'Ford', model: 'F-150', plate: 'ab18 xyz' },
  mileage: 86_500,
  workItems: ['Oil change'],
}

describe('sanitise', () => {
  it('passes a clean extraction through', () => {
    expect(sanitise(base)).toEqual({
      customerName: 'John Smith',
      vehicle: { year: 2018, make: 'Ford', model: 'F-150', plate: 'AB18 XYZ' },
      mileage: 86_500,
      workItems: ['Oil change'],
    })
  })

  it('uppercases the plate but preserves the spacing the speaker used', () => {
    expect(sanitise(base).vehicle.plate).toBe('AB18 XYZ')
  })

  it('treats blank strings as absent rather than writing empty fields', () => {
    const result = sanitise({
      ...base,
      customerName: '   ',
      vehicle: { year: null, make: '', model: null, plate: '  ' },
    })
    expect(result.customerName).toBeNull()
    expect(result.vehicle).toEqual({ year: null, make: null, model: null, plate: null })
  })

  it('drops empty work items instead of adding blank invoice lines', () => {
    expect(sanitise({ ...base, workItems: ['Oil change', '', '   '] }).workItems).toEqual([
      'Oil change',
    ])
  })

  it('caps the number of work items', () => {
    const many = Array.from({ length: 40 }, (_, index) => `Job ${index}`)
    expect(sanitise({ ...base, workItems: many }).workItems).toHaveLength(25)
  })

  it('survives a malformed result without throwing', () => {
    const malformed = { workItems: null } as unknown as ExtractResult
    expect(() => sanitise(malformed)).not.toThrow()
    expect(sanitise(malformed).workItems).toEqual([])
  })
})

describe('stripAmounts — money must never reach a work item', () => {
  it('removes a trailing price clause but keeps the work', () => {
    expect(stripAmounts('Replaced front brake pads for £89')).toBe(
      'Replaced front brake pads',
    )
    expect(stripAmounts('Fitted new tyres at $240')).toBe('Fitted new tyres')
    expect(stripAmounts('Oil service costing 45 pounds')).toBe('Oil service')
  })

  it('removes a trailing duration clause but keeps the work', () => {
    expect(stripAmounts('Diagnosed electrical fault took 2 hours')).toBe(
      'Diagnosed electrical fault',
    )
    expect(stripAmounts('Full valet taking three hours')).toBe('Full valet')
  })

  it('removes a parenthesised amount', () => {
    expect(stripAmounts('Front brake pads (£89)')).toBe('Front brake pads')
    expect(stripAmounts('Engine diagnostic (90 minutes)')).toBe('Engine diagnostic')
  })

  it('leaves legitimate numbers in work descriptions alone', () => {
    // These are the false positives that would damage real invoices.
    expect(stripAmounts('Replaced 4 spark plugs')).toBe('Replaced 4 spark plugs')
    expect(stripAmounts('Topped up 5W-30 oil')).toBe('Topped up 5W-30 oil')
    expect(stripAmounts('Fitted 2 front tyres')).toBe('Fitted 2 front tyres')
    expect(stripAmounts('Checked all 4 wheel bearings')).toBe('Checked all 4 wheel bearings')
  })

  it('leaves a non-amount trailing clause alone', () => {
    expect(stripAmounts('Replaced pads for the offside front')).toBe(
      'Replaced pads for the offside front',
    )
  })

  it('is applied by sanitise', () => {
    const result = sanitise({
      ...base,
      workItems: ['Front brake pads for £89', 'Oil change took 1 hour'],
    })
    expect(result.workItems).toEqual(['Front brake pads', 'Oil change'])
  })
})

describe('containsMoney', () => {
  it('detects currency amounts', () => {
    expect(containsMoney('£145')).toBe(true)
    expect(containsMoney('$89.00')).toBe(true)
    expect(containsMoney('€50')).toBe(true)
    expect(containsMoney('145 pounds')).toBe(true)
    expect(containsMoney('12 quid')).toBe(true)
  })

  it('does not treat a bare number as money', () => {
    expect(containsMoney('4 spark plugs')).toBe(false)
    expect(containsMoney('5W-30')).toBe(false)
  })
})

describe('containsDuration', () => {
  it('detects labour time', () => {
    expect(containsDuration('2 hours')).toBe(true)
    expect(containsDuration('2.5 hrs')).toBe(true)
    expect(containsDuration('90 minutes')).toBe(true)
    expect(containsDuration('an hour')).toBe(true)
    expect(containsDuration('three hours')).toBe(true)
  })

  it('does not treat part counts as durations', () => {
    expect(containsDuration('4 spark plugs')).toBe(false)
  })
})

describe('plausibleYear', () => {
  const now = new Date('2026-08-16T00:00:00Z')

  it('accepts realistic vehicle years', () => {
    expect(plausibleYear(2018, now)).toBe(2018)
    expect(plausibleYear(1965, now)).toBe(1965)
  })

  it('rejects transcription artefacts', () => {
    expect(plausibleYear(20, now)).toBeNull()
    expect(plausibleYear(1899, now)).toBeNull()
    expect(plausibleYear(2050, now)).toBeNull()
    expect(plausibleYear(2018.5, now)).toBeNull()
  })

  it('allows next year, for a plated-early new vehicle', () => {
    expect(plausibleYear(2027, now)).toBe(2027)
  })
})

describe('plausibleMileage', () => {
  it('accepts realistic readings', () => {
    expect(plausibleMileage(86_500)).toBe(86_500)
    expect(plausibleMileage(0)).toBe(0)
  })

  it('rejects impossible readings', () => {
    expect(plausibleMileage(-1)).toBeNull()
    expect(plausibleMileage(9_000_000)).toBeNull()
    expect(plausibleMileage(1234.5)).toBeNull()
  })
})
