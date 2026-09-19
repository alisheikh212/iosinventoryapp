import { addMinor, mulDiv } from './money'

/**
 * Invoice arithmetic. Pure functions with no I/O so they can be tested without
 * a simulator, and so the same numbers can be verified in isolation from the
 * template that renders them.
 *
 * Rounding happens only where a value leaves integer precision — each parts
 * line and the tax step — using half-up away from zero.
 */

export type PartLine = {
  /** Quantity × 100. 1.5 units is stored as 150. */
  quantityCenti: number
  unitCostMinor: number
}

export type TotalsInput = {
  parts: PartLine[]
  /** Hours × 100. 2.5 hours is stored as 250. */
  labourHoursCenti: number
  labourRateMinor: number
  taxEnabled: boolean
  /** Basis points. 20% is stored as 2000. */
  taxRateBps: number
  /**
   * A flat amount off, in minor units. Optional and usually absent.
   *
   * A fixed amount rather than a percentage on purpose: "knock a tenner off"
   * is what actually gets said on a driveway, and a percentage introduces a
   * second rounding step for a discount that was never thought of in percent.
   */
  discountMinor?: number
}

export type Totals = {
  partsSubtotalMinor: number
  labourMinor: number
  /**
   * The discount actually applied, after clamping. May be less than what was
   * asked for, and is zero far more often than not.
   */
  discountMinor: number
  /** Parts plus labour, less any discount. This is the amount tax is charged on. */
  subtotalMinor: number
  taxMinor: number
  totalMinor: number
}

/** Line total for a single part. Rounded to the minor unit. */
export function partLineTotalMinor(line: PartLine): number {
  return mulDiv(line.unitCostMinor, line.quantityCenti, 100)
}

export function calculateTotals(input: TotalsInput): Totals {
  const partsSubtotalMinor = addMinor(...input.parts.map(partLineTotalMinor))
  const labourMinor = mulDiv(input.labourRateMinor, input.labourHoursCenti, 100)
  const gross = addMinor(partsSubtotalMinor, labourMinor)

  // Clamped to the work actually done. A discount larger than the job is a
  // typo — an extra zero — and honouring it literally would produce a negative
  // invoice, which is a refund the app has no concept of and the trader did
  // not mean to issue.
  const discountMinor = clamp(Math.round(input.discountMinor ?? 0), 0, gross)

  // Discount comes off **before** tax, which is not a stylistic choice: tax is
  // owed on what the customer is actually charged. Applying it afterwards
  // would overstate the VAT on every discounted invoice and hand HMRC money
  // that was never collected.
  const subtotalMinor = gross - discountMinor
  const taxMinor = input.taxEnabled ? mulDiv(subtotalMinor, input.taxRateBps, 10_000) : 0
  const totalMinor = addMinor(subtotalMinor, taxMinor)

  return { partsSubtotalMinor, labourMinor, discountMinor, subtotalMinor, taxMinor, totalMinor }
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(Math.max(value, min), max)
}
