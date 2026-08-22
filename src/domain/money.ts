/**
 * All monetary values in this app are integers in a currency's minor unit
 * (pence, cents). Floating-point arithmetic on currency is the single most
 * common source of correctness bugs in invoicing software, so it is not used
 * anywhere: parsing, arithmetic and rounding all happen on integers here.
 *
 * Variables holding minor units are suffixed `Minor` throughout the codebase.
 */

/** Currencies whose minor unit is not 1/100. Defaults to 2 decimal places. */
const EXPONENT_OVERRIDES: Record<string, number> = {
  JPY: 0,
  KRW: 0,
  ISK: 0,
  KWD: 3,
  BHD: 3,
  OMR: 3,
}

export function minorUnitExponent(currencyCode: string): number {
  return EXPONENT_OVERRIDES[currencyCode.toUpperCase()] ?? 2
}

/**
 * Integer multiply-then-divide with half-up rounding away from zero.
 *
 * Used for every derived money value (quantity × unit cost, hours × rate,
 * subtotal × tax rate) so intermediate precision is never lost to floats.
 */
export function mulDiv(value: number, multiplier: number, divisor: number): number {
  if (divisor === 0) throw new Error('mulDiv: divisor must not be zero')
  const product = value * multiplier
  if (!Number.isSafeInteger(product)) {
    throw new Error(`mulDiv: intermediate product ${product} exceeds safe integer range`)
  }
  const sign = product < 0 ? -1 : 1
  const absolute = Math.abs(product)
  const absoluteDivisor = Math.abs(divisor)
  return sign * Math.floor((absolute + absoluteDivisor / 2) / absoluteDivisor)
}

export function addMinor(...values: number[]): number {
  return values.reduce((sum, value) => sum + assertMinor(value), 0)
}

export function subtractMinor(a: number, b: number): number {
  return assertMinor(a) - assertMinor(b)
}

function assertMinor(value: number): number {
  if (!Number.isInteger(value)) {
    throw new Error(`Money values must be integers in minor units, received ${value}`)
  }
  return value
}

export type DecimalSeparator = '.' | ','

/**
 * Parses free text into minor units. Returns null for anything unparseable so
 * callers can leave a field untouched rather than silently writing a zero.
 *
 * The caller supplies the region's decimal separator rather than the parser
 * guessing per string. Guessing is not safe here: "1.005" is £1.01 under a dot
 * convention and €1005 under a comma one, so any heuristic is a 1000× error in
 * one direction or the other. Region is always known, so it is passed in.
 *
 * Whatever is not the decimal separator is treated as grouping and discarded.
 */
export function parseMoneyToMinor(
  input: string,
  currencyCode: string,
  decimalSeparator: DecimalSeparator = '.',
): number | null {
  const trimmed = input.trim()
  if (trimmed === '') return null

  const isNegative = /^-/.test(trimmed)
  const thousandsSeparator = decimalSeparator === '.' ? ',' : '.'

  let cleaned = ''
  for (const character of trimmed.split(thousandsSeparator).join('')) {
    if (character >= '0' && character <= '9') cleaned += character
    else if (character === decimalSeparator) cleaned += character
  }
  if (cleaned === '') return null

  const decimalIndex = cleaned.lastIndexOf(decimalSeparator)
  const whole = decimalIndex === -1 ? cleaned : cleaned.slice(0, decimalIndex)
  const fraction = decimalIndex === -1 ? '' : cleaned.slice(decimalIndex + 1)

  const wholeDigits = whole.replace(/[^0-9]/g, '')
  const fractionDigits = fraction.replace(/[^0-9]/g, '')
  if (wholeDigits === '' && fractionDigits === '') return null

  const exponent = minorUnitExponent(currencyCode)
  const paddedFraction = fractionDigits.padEnd(exponent, '0')
  const truncatedFraction = paddedFraction.slice(0, exponent)
  const roundUp =
    paddedFraction.length > exponent && Number(paddedFraction[exponent]) >= 5

  const magnitude =
    Number(wholeDigits || '0') * 10 ** exponent +
    Number(truncatedFraction || '0') +
    (roundUp ? 1 : 0)

  if (!Number.isSafeInteger(magnitude)) return null
  return isNegative ? -magnitude : magnitude
}

/** Formats minor units for display, e.g. 34050 GBP -> "£340.50". */
export function formatMoney(
  minor: number,
  currencyCode: string,
  locale?: string,
): string {
  const exponent = minorUnitExponent(currencyCode)
  const major = minor / 10 ** exponent
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currencyCode,
    minimumFractionDigits: exponent,
    maximumFractionDigits: exponent,
  }).format(major)
}

/** Formats minor units without a currency symbol, for editable input fields. */
export function formatMoneyForInput(minor: number, currencyCode: string): string {
  const exponent = minorUnitExponent(currencyCode)
  if (exponent === 0) return String(minor)
  const sign = minor < 0 ? '-' : ''
  const absolute = Math.abs(minor)
  const whole = Math.floor(absolute / 10 ** exponent)
  const fraction = String(absolute % 10 ** exponent).padStart(exponent, '0')
  return `${sign}${whole}.${fraction}`
}

/** Centihours: 2.5 hours is stored as 250. Mirrors the money integer rule. */
export function parseHoursToCenti(input: string): number | null {
  const trimmed = input.trim()
  if (trimmed === '') return null
  const normalised = trimmed.replace(',', '.')
  if (!/^-?\d*\.?\d*$/.test(normalised) || normalised === '.' || normalised === '-') {
    return null
  }
  const value = Number(normalised)
  if (!Number.isFinite(value)) return null
  return Math.round(value * 100)
}

export function formatHours(centi: number): string {
  const hours = centi / 100
  return Number.isInteger(hours) ? String(hours) : hours.toFixed(2).replace(/0$/, '')
}
