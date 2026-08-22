import { logError, logInfo, scrub, setLogSink, type LogRecord } from '@/log'

/**
 * The PII rule is not negotiable and applies in dev builds too (docs/PRD.md
 * §11). These tests are the enforcement for everything that carries free text —
 * the type system handles the rest by refusing anything but numbers and
 * booleans in a log context.
 */
describe('scrub', () => {
  it('removes email addresses', () => {
    expect(scrub('failed for dave@smithmobile.co.uk')).toBe('failed for [email]')
    expect(scrub('john.smith+jobs@example.co.uk bounced')).toBe('[email] bounced')
  })

  it('removes phone numbers in the shapes this audience actually uses', () => {
    expect(scrub('called 07700 900123')).toBe('called [phone]')
    expect(scrub('called +44 7700 900123')).toBe('called [phone]')
    expect(scrub('called (555) 123-4567')).toBe('called [phone]')
  })

  it('removes registration plates, which identify a vehicle and its owner', () => {
    expect(scrub('vehicle AB18 XYZ failed')).toBe('vehicle [plate] failed')
    expect(scrub('vehicle AB18XYZ failed')).toBe('vehicle [plate] failed')
    expect(scrub('rego 12-D-45678 failed')).toBe('rego [plate] failed')
  })

  it('removes long digit runs that could be an account or ID number', () => {
    // Which label it lands under does not matter — a bare ten-digit run is as
    // likely to be a phone number as an account number. What matters is that
    // no digit of it survives.
    const result = scrub('ref 1234567890')
    expect(result).not.toMatch(/\d/)
    expect(result).toMatch(/ref \[(number|phone)\]/)
  })

  it('leaves ordinary diagnostic text alone', () => {
    expect(scrub('could not write the invoice PDF')).toBe('could not write the invoice PDF')
    expect(scrub('SQLITE_FULL: database or disk is full')).toBe(
      'SQLITE_FULL: database or disk is full',
    )
  })

  it('keeps small numbers, which carry no identity', () => {
    // Mileage and counts are useful in a log and identify nobody on their own.
    expect(scrub('3 photos, 2 parts')).toBe('3 photos, 2 parts')
  })

  it('caps runaway messages so a log cannot carry a document', () => {
    const long = 'x'.repeat(5000)
    const result = scrub(long)
    expect(result.length).toBeLessThan(400)
    expect(result.endsWith('…')).toBe(true)
  })
})

describe('log records', () => {
  let records: LogRecord[]

  beforeEach(() => {
    records = []
    setLogSink((record) => records.push(record))
  })

  it('scrubs the message before it reaches the sink', () => {
    logInfo('invoice', 'shared with dave@example.com')
    expect(records[0].message).toBe('shared with [email]')
  })

  it('scrubs a message carried on a thrown error', () => {
    logError('db', 'could not save the customer', new Error('UNIQUE failed: 07700 900123'))
    expect(records[0].message).not.toContain('900123')
    expect(records[0].message).toContain('[phone]')
  })

  it('keeps the error type, which is the useful part for debugging', () => {
    logError('pdf', 'generation failed', new TypeError('bad input'))
    expect(records[0].errorName).toBe('TypeError')
  })

  it('passes structured context through untouched', () => {
    logError('photo', 'could not save', undefined, { photoCount: 3, fromCamera: true })
    expect(records[0].context).toEqual({ photoCount: 3, fromCamera: true })
  })

  it('survives a non-Error being thrown', () => {
    logError('ui', 'something failed', 'a bare string')
    expect(records[0].message).toBe('something failed')
    expect(records[0].errorName).toBeUndefined()
  })
})
