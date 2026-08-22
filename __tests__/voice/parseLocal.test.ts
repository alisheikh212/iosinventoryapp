import {
  isCloseEnough,
  levenshtein,
  matchCustomer,
  matchMileage,
  matchPlate,
  matchYear,
  parseLocally,
} from '@/voice/parseLocal'
import { sanitise } from '@/voice/sanitise'

/**
 * The local extractor. Its job is not to match a language model — it is to be
 * right about the closed set (the user's own saved customers and vehicles) and
 * to fail by leaving a field empty rather than by filling it wrongly.
 */

const SAVED_CUSTOMERS = ['John Smith', 'Dave Patel', 'Sarah O’Connor']
const SAVED_VEHICLES = ['2018 Ford F-150', '2020 Toyota HiLux']

function parse(transcript: string, regionCode = 'GB') {
  return sanitise(
    parseLocally({
      transcript,
      regionCode,
      knownCustomers: SAVED_CUSTOMERS,
      knownVehicles: SAVED_VEHICLES,
    }),
  )
}

describe('the everyday utterance', () => {
  it('splits a clean job note into fields', () => {
    const result = parse('John Smith, Ford F-150, oil change and front brake pads')

    expect(result.customerName).toBe('John Smith')
    expect(result.vehicle.make).toBe('Ford')
    expect(result.vehicle.model).toBe('F-150')
    expect(result.workItems).toEqual(['Oil change', 'Front brake pads'])
  })

  it('handles the rambling version a mechanic actually says', () => {
    const result = parse(
      "Right so that's John Smith's F-150, did an oil change and replaced the front brake pads",
    )

    expect(result.customerName).toBe('John Smith')
    expect(result.vehicle.model).toBe('F-150')
    expect(result.workItems.length).toBeGreaterThanOrEqual(2)
  })

  it('never puts the customer or vehicle into a work item', () => {
    const result = parse('John Smith, Ford F-150, oil change')
    for (const item of result.workItems) {
      expect(item.toLowerCase()).not.toContain('john')
      expect(item.toLowerCase()).not.toContain('smith')
      expect(item.toLowerCase()).not.toContain('ford')
      expect(item.toLowerCase()).not.toContain('f-150')
    }
  })
})

describe('matching the closed set — where local beats open-ended extraction', () => {
  it('recovers a customer whose name was mis-transcribed', () => {
    // Speech recognition mangles proper nouns; the saved list is the fix.
    expect(matchCustomer('john smyth ford f-150 oil change', SAVED_CUSTOMERS)).toBe(
      'John Smith',
    )
    expect(matchCustomer('jon smith needs an oil change', SAVED_CUSTOMERS)).toBe(
      'John Smith',
    )
  })

  it('requires every part of a name, so it cannot pick the wrong John', () => {
    expect(matchCustomer('john said the brakes are noisy', ['John Smith', 'John Doe']))
      .toBeNull()
  })

  it('returns null rather than guessing at an unknown customer', () => {
    expect(matchCustomer('mrs henderson volvo v40 service', SAVED_CUSTOMERS)).toBeNull()
  })

  it('matches a saved vehicle by its distinctive model', () => {
    const result = parse('did the hilux, oil and filter')
    expect(result.vehicle.make).toBe('Toyota')
    expect(result.vehicle.model).toBe('HiLux')
    expect(result.vehicle.year).toBe(2020)
  })
})

describe('vehicles not in the saved set', () => {
  it('reads make and model from a known manufacturer', () => {
    const result = parse('new customer, Vauxhall Corsa, replaced the wipers')
    expect(result.vehicle.make).toBe('Vauxhall')
    expect(result.vehicle.model).toBe('Corsa')
  })

  it('does not match a make inside another word', () => {
    // "mg" must not fire on "damage".
    const result = parse('assessed the damage to the rear panel')
    expect(result.vehicle.make).toBeNull()
  })

  it('stops the model at a clause break', () => {
    const result = parse('Ford, oil change and air filter')
    expect(result.vehicle.make).toBe('Ford')
    expect(result.vehicle.model).toBeNull()
  })
})

describe('numbers', () => {
  it('reads a year', () => {
    expect(matchYear('2018 ford f-150 oil change')).toBe(2018)
  })

  it('reads mileage with a unit', () => {
    expect(matchMileage('86500 miles on the clock')).toBe(86_500)
    expect(matchMileage('86,500 miles')).toBe(86_500)
    expect(matchMileage('142000 km')).toBe(142_000)
  })

  it('reads a labelled mileage', () => {
    expect(matchMileage('mileage was 86500')).toBe(86_500)
  })

  it('does not invent a mileage from a bare number', () => {
    expect(matchMileage('replaced 4 spark plugs')).toBeNull()
  })

  it('reads a UK registration plate', () => {
    expect(matchPlate('reg is AB18 XYZ', 'GB')).toBe('AB18 XYZ')
    expect(matchPlate('ab18xyz', 'GB')).toBe('AB18XYZ')
  })

  it('does not guess a plate for a region with no pattern', () => {
    expect(matchPlate('plate is 8ABC123', 'US')).toBeNull()
  })
})

describe('the money rule holds on this path too', () => {
  it('never returns a price, even when one was spoken', () => {
    const result = parse('John Smith Ford F-150, front brake pads for £89')
    const joined = result.workItems.join(' ')
    expect(joined).not.toMatch(/£|\$|\d+\s*(?:pounds|dollars)/)
    expect(joined.toLowerCase()).toContain('brake pads')
  })

  it('never returns labour hours', () => {
    const result = parse('John Smith, diagnosed the fault, took 2 hours')
    expect(result.workItems.join(' ')).not.toMatch(/\bhours?\b/)
  })
})

describe('degrading safely', () => {
  it('returns empty fields rather than wrong ones for an unparseable note', () => {
    const result = parse('erm yeah so the thing with the noise')
    expect(result.customerName).toBeNull()
    expect(result.vehicle.make).toBeNull()
    // Whatever it cannot classify stays as work text for the user to correct.
    expect(() => result.workItems).not.toThrow()
  })

  it('handles an empty transcript', () => {
    const result = parse('')
    expect(result.customerName).toBeNull()
    expect(result.workItems).toEqual([])
  })

  it('strips filler from the start of a work item', () => {
    const result = parse('John Smith, so I did an oil change')
    expect(result.workItems[0]).not.toMatch(/^(so|i|did)\b/i)
  })
})

describe('fuzzy matching primitives', () => {
  it('computes edit distance', () => {
    expect(levenshtein('smith', 'smyth')).toBe(1)
    expect(levenshtein('smith', 'smith')).toBe(0)
    expect(levenshtein('', 'abc')).toBe(3)
  })

  it('scales tolerance to word length', () => {
    expect(isCloseEnough('smyth', 'smith')).toBe(true)
    expect(isCloseEnough('dave', 'dave')).toBe(true)
    // Short words must match exactly, or "Ali" would match "Ana".
    expect(isCloseEnough('ana', 'ali')).toBe(false)
  })
})
