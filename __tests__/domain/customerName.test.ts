import { findCustomerByName, normaliseCustomerName } from '@/domain/customerName'

const saved = [
  { id: 'c1', name: 'Dave Patel' },
  { id: 'c2', name: "Aoife O'Neill" },
  { id: 'c3', name: 'J Patel' },
]

describe('normaliseCustomerName', () => {
  it('folds case', () => {
    expect(normaliseCustomerName('DAVE PATEL')).toBe('dave patel')
  })

  it('trims and collapses inner whitespace', () => {
    expect(normaliseCustomerName('  Dave   Patel ')).toBe('dave patel')
  })

  it('keeps punctuation and accents, which may distinguish two people', () => {
    expect(normaliseCustomerName("O'Neill")).toBe("o'neill")
    expect(normaliseCustomerName('Müller')).toBe('müller')
  })
})

describe('findCustomerByName', () => {
  it('reuses an exact match', () => {
    expect(findCustomerByName(saved, 'Dave Patel')?.id).toBe('c1')
  })

  it('reuses a match that differs only in case or spacing', () => {
    expect(findCustomerByName(saved, 'dave patel')?.id).toBe('c1')
    expect(findCustomerByName(saved, ' Dave  Patel  ')?.id).toBe('c1')
  })

  it('does not match on a first name alone', () => {
    expect(findCustomerByName(saved, 'Dave')).toBeNull()
  })

  it('does not match on a surname alone', () => {
    expect(findCustomerByName(saved, 'Patel')).toBeNull()
  })

  // The case that makes fuzzy matching unacceptable: an initial and a full
  // first name may be one person or may be two, and only the tradesperson
  // knows which. A new customer is recoverable; an invoice on the wrong
  // account is not.
  it('does not treat an initial as the same person as a full first name', () => {
    expect(findCustomerByName(saved, 'Jay Patel')).toBeNull()
    expect(findCustomerByName(saved, 'J Patel')?.id).toBe('c3')
  })

  it('does not match a near-miss spelling', () => {
    expect(findCustomerByName(saved, 'Dave Patell')).toBeNull()
    expect(findCustomerByName(saved, 'Aoife ONeill')).toBeNull()
  })

  it('returns null for an empty or blank name rather than an empty-named row', () => {
    expect(findCustomerByName([{ id: 'blank', name: '   ' }], '')).toBeNull()
    expect(findCustomerByName([{ id: 'blank', name: '   ' }], '  ')).toBeNull()
  })

  it('returns null when nothing is on file yet', () => {
    expect(findCustomerByName([], 'Dave Patel')).toBeNull()
  })

  it('returns the first match when the list already holds duplicates', () => {
    const duplicated = [
      { id: 'a', name: 'Dave Patel' },
      { id: 'b', name: 'dave patel' },
    ]
    expect(findCustomerByName(duplicated, 'Dave Patel')?.id).toBe('a')
  })
})
