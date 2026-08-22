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
}

export type Totals = {
  partsSubtotalMinor: number
  labourMinor: number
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
  const subtotalMinor = addMinor(partsSubtotalMinor, labourMinor)
  const taxMinor = input.taxEnabled ? mulDiv(subtotalMinor, input.taxRateBps, 10_000) : 0
  const totalMinor = addMinor(subtotalMinor, taxMinor)

  return { partsSubtotalMinor, labourMinor, subtotalMinor, taxMinor, totalMinor }
}
