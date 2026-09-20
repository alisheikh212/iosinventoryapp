import { initialsOf } from '@/domain/initials'
import { formatPlate, isLongPlate, normalisePlate } from '@/domain/plate'

/**
 * The plate is the identity anchor on every list row, so the cases that
 * matter are the ones where a confident reformat would be wrong — the app
 * serves several countries and their formats do not agree.
 */

describe('normalisePlate', () => {
  it('uppercases and collapses spacing', () => {
    expect(normalisePlate('  ab12   cde ')).toBe('AB12 CDE')
  })
})

describe('formatPlate', () => {
  it('spaces a current UK plate, however it was typed', () => {
    expect(formatPlate('AB12CDE')).toBe('AB12 CDE')
    expect(formatPlate('ab12cde')).toBe('AB12 CDE')
    expect(formatPlate('AB12  CDE')).toBe('AB12 CDE')
  })

  it('leaves foreign formats exactly as entered', () => {
    // Inventing a space in the wrong place is worse than adding none.
    expect(formatPlate('12-D-12345')).toBe('12-D-12345')
    expect(formatPlate('XX-99-XX')).toBe('XX-99-XX')
    expect(formatPlate('1ABC234')).toBe('1ABC234')
  })

  it('leaves older UK formats alone rather than guessing', () => {
    expect(formatPlate('A123 BCD')).toBe('A123 BCD')
    expect(formatPlate('ABC 123A')).toBe('ABC 123A')
  })

  it('is null for nothing, so a caller can drop the chip entirely', () => {
    expect(formatPlate(null)).toBeNull()
    expect(formatPlate(undefined)).toBeNull()
    expect(formatPlate('   ')).toBeNull()
  })
})

describe('isLongPlate', () => {
  it('flags plates too long to set at full size', () => {
    expect(isLongPlate('AB12 CDE')).toBe(false)
    expect(isLongPlate('12-D-12345')).toBe(true)
  })

  it('is false when there is no plate at all', () => {
    expect(isLongPlate(null)).toBe(false)
  })
})

describe('initialsOf', () => {
  it('takes the first and last word, not the first two letters', () => {
    expect(initialsOf("Gary O'Neill")).toBe('GO')
    expect(initialsOf('Priya Raghunathan')).toBe('PR')
  })

  it('skips middle names', () => {
    expect(initialsOf('Ann Marie Casey')).toBe('AC')
  })

  it('handles a single name', () => {
    expect(initialsOf('Marek')).toBe('M')
  })

  it('tolerates stray spacing', () => {
    expect(initialsOf('  tom   fletcher ')).toBe('TF')
  })

  it('gives a dash rather than an empty circle', () => {
    expect(initialsOf('   ')).toBe('—')
  })
})
