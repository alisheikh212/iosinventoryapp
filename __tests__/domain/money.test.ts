import {
  addMinor,
  formatMoney,
  formatMoneyForInput,
  formatHours,
  minorUnitExponent,
  mulDiv,
  parseHoursToCenti,
  parseMoneyToMinor,
  subtractMinor,
} from '@/domain/money'

describe('minorUnitExponent', () => {
  it('defaults to two decimal places', () => {
    expect(minorUnitExponent('GBP')).toBe(2)
    expect(minorUnitExponent('usd')).toBe(2)
  })

  it('handles currencies without minor units', () => {
    expect(minorUnitExponent('JPY')).toBe(0)
  })
})

describe('mulDiv', () => {
  it('multiplies and divides without floating point drift', () => {
    // 2.5 hours at £75.00 = £187.50
    expect(mulDiv(7500, 250, 100)).toBe(18750)
  })

  it('rounds half up, away from zero', () => {
    expect(mulDiv(1, 5, 10)).toBe(1)
    expect(mulDiv(1, 4, 10)).toBe(0)
    expect(mulDiv(-1, 5, 10)).toBe(-1)
  })

  it('computes tax at 20% correctly', () => {
    expect(mulDiv(34050, 2000, 10_000)).toBe(6810)
  })

  it('rounds a fractional tax result rather than truncating', () => {
    // 999 × 20% = 199.8 -> 200
    expect(mulDiv(999, 2000, 10_000)).toBe(200)
  })

  it('rejects a zero divisor', () => {
    expect(() => mulDiv(100, 1, 0)).toThrow(/divisor/)
  })

  it('rejects intermediate products beyond safe integer range', () => {
    expect(() => mulDiv(Number.MAX_SAFE_INTEGER, 1000, 100)).toThrow(/safe integer/)
  })
})

describe('addMinor / subtractMinor', () => {
  it('adds integer minor units', () => {
    expect(addMinor(14500, 18750)).toBe(33250)
    expect(addMinor()).toBe(0)
  })

  it('subtracts integer minor units', () => {
    expect(subtractMinor(33250, 14500)).toBe(18750)
  })

  it('refuses non-integer input, which would mean a float leaked in', () => {
    expect(() => addMinor(145.5)).toThrow(/integers in minor units/)
  })
})

describe('parseMoneyToMinor', () => {
  it('parses whole amounts', () => {
    expect(parseMoneyToMinor('145', 'GBP')).toBe(14500)
  })

  it('parses decimal amounts', () => {
    expect(parseMoneyToMinor('145.50', 'GBP')).toBe(14550)
    expect(parseMoneyToMinor('145.5', 'GBP')).toBe(14550)
  })

  it('ignores currency symbols and whitespace', () => {
    expect(parseMoneyToMinor('  £145.50 ', 'GBP')).toBe(14550)
    expect(parseMoneyToMinor('$1450', 'USD')).toBe(145000)
  })

  it('discards grouping separators', () => {
    expect(parseMoneyToMinor('1,450', 'GBP')).toBe(145000)
    expect(parseMoneyToMinor('1,234.56', 'GBP')).toBe(123456)
  })

  it('honours a comma decimal convention when the region uses one', () => {
    expect(parseMoneyToMinor('1.234,56', 'EUR', ',')).toBe(123456)
    expect(parseMoneyToMinor('1.450', 'EUR', ',')).toBe(145000)
  })

  it('never guesses the separator convention', () => {
    // The same string means £1.01 under a dot convention and €1005 under a
    // comma one. Guessing here is a 1000x billing error, so the region decides.
    expect(parseMoneyToMinor('1.005', 'GBP', '.')).toBe(101)
    expect(parseMoneyToMinor('1.005', 'EUR', ',')).toBe(100500)
  })

  it('rounds sub-minor-unit precision half up', () => {
    expect(parseMoneyToMinor('1.005', 'GBP')).toBe(101)
    expect(parseMoneyToMinor('1.004', 'GBP')).toBe(100)
  })

  it('handles currencies with no minor unit', () => {
    expect(parseMoneyToMinor('1450', 'JPY')).toBe(1450)
  })

  it('returns null rather than zero for unparseable input', () => {
    expect(parseMoneyToMinor('', 'GBP')).toBeNull()
    expect(parseMoneyToMinor('   ', 'GBP')).toBeNull()
    expect(parseMoneyToMinor('abc', 'GBP')).toBeNull()
    expect(parseMoneyToMinor('£', 'GBP')).toBeNull()
  })

  it('parses negative amounts', () => {
    expect(parseMoneyToMinor('-145.50', 'GBP')).toBe(-14550)
  })
})

describe('formatMoney', () => {
  it('formats minor units with the currency symbol', () => {
    expect(formatMoney(34050, 'GBP', 'en-GB')).toBe('£340.50')
    expect(formatMoney(0, 'GBP', 'en-GB')).toBe('£0.00')
  })

  it('always shows the full minor unit precision', () => {
    expect(formatMoney(34000, 'GBP', 'en-GB')).toBe('£340.00')
  })

  it('omits decimals for currencies without a minor unit', () => {
    // The rendered symbol varies by locale and ICU version ("¥" vs "JP¥"), so
    // assert the behaviour that matters rather than the exact glyph.
    const formatted = formatMoney(1450, 'JPY', 'en-GB')
    expect(formatted).toContain('1,450')
    expect(formatted).not.toContain('.')
  })
})

describe('formatMoneyForInput', () => {
  it('renders an editable value with no symbol', () => {
    expect(formatMoneyForInput(34050, 'GBP')).toBe('340.50')
    expect(formatMoneyForInput(5, 'GBP')).toBe('0.05')
    expect(formatMoneyForInput(-34050, 'GBP')).toBe('-340.50')
  })

  it('renders whole units for currencies without a minor unit', () => {
    expect(formatMoneyForInput(1450, 'JPY')).toBe('1450')
  })

  it('round-trips through the parser', () => {
    const original = 123456
    expect(parseMoneyToMinor(formatMoneyForInput(original, 'GBP'), 'GBP')).toBe(original)
  })
})

describe('parseHoursToCenti', () => {
  it('parses decimal hours', () => {
    expect(parseHoursToCenti('2.5')).toBe(250)
    expect(parseHoursToCenti('2')).toBe(200)
    expect(parseHoursToCenti('0.25')).toBe(25)
  })

  it('accepts a comma decimal separator', () => {
    expect(parseHoursToCenti('2,5')).toBe(250)
  })

  it('returns null for unparseable input', () => {
    expect(parseHoursToCenti('')).toBeNull()
    expect(parseHoursToCenti('abc')).toBeNull()
    expect(parseHoursToCenti('.')).toBeNull()
  })
})

describe('formatHours', () => {
  it('renders whole hours without decimals', () => {
    expect(formatHours(200)).toBe('2')
  })

  it('renders fractional hours', () => {
    expect(formatHours(250)).toBe('2.5')
    expect(formatHours(25)).toBe('0.25')
  })
})
