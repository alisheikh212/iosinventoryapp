/**
 * Content validation for voice extraction results.
 *
 * The JSON schema constrains the *shape* of the model's output; this constrains
 * the *content*. It is defence in depth for the one rule that matters most: a
 * model that ignored the no-numbers instruction must not be able to put a price
 * or an hour count into a work item, because that becomes a wrong bill
 * (docs/PRD.md §6).
 *
 * Pure — no SDK, no network, no platform APIs — so it is unit tested.
 */

export type ExtractResult = {
  customerName: string | null
  vehicle: {
    year: number | null
    make: string | null
    model: string | null
    plate: string | null
  }
  mileage: number | null
  workItems: string[]
}

const MAX_WORK_ITEMS = 25

/**
 * Money written as a currency amount: "£145", "$89.00", "145 pounds", "12 quid".
 * A bare number is left alone — "5W-30 oil" and "front brake pads x2" are
 * legitimate, and stripping them would damage real work descriptions.
 */
const CURRENCY_PATTERN =
  /(?:[£$€]\s?\d|(?:\d[\d,.]*)\s*(?:pounds?|dollars?|euros?|quid|bucks)\b)/i

/** Labour time: "2.5 hours", "two hours", "90 minutes", "an hour and a half". */
const DURATION_PATTERN =
  /\b(?:\d[\d.,]*|an?|one|two|three|four|five|six|seven|eight|nine|ten|half)\s*(?:and\s+a\s+half\s*)?(?:hours?|hrs?|minutes?|mins?)\b/i

export function containsMoney(text: string): boolean {
  return CURRENCY_PATTERN.test(text)
}

export function containsDuration(text: string): boolean {
  return DURATION_PATTERN.test(text)
}

export function sanitise(result: ExtractResult): ExtractResult {
  return {
    customerName: emptyToNull(result.customerName),
    vehicle: {
      year: plausibleYear(result.vehicle?.year ?? null),
      make: emptyToNull(result.vehicle?.make ?? null),
      model: emptyToNull(result.vehicle?.model ?? null),
      plate: emptyToNull(result.vehicle?.plate ?? null)?.toUpperCase() ?? null,
    },
    mileage: plausibleMileage(result.mileage ?? null),
    workItems: (result.workItems ?? [])
      .map(stripAmounts)
      .map((item) => item.trim().replace(/\s{2,}/g, ' '))
      .filter((item) => item !== '')
      .slice(0, MAX_WORK_ITEMS),
  }
}

/**
 * Removes a trailing price or duration clause from a work item rather than
 * dropping the item — "Replaced front pads for £89" should still record that
 * the pads were replaced.
 */
export function stripAmounts(item: string): string {
  let cleaned = item

  // Trailing clause introduced by a preposition or dash: "— £89", "for 2 hours".
  cleaned = cleaned.replace(
    /[\s,–—-]*\b(?:for|at|costing|priced at|took|taking)\b[^,.;]*$/i,
    (match) => (containsMoney(match) || containsDuration(match) ? '' : match),
  )

  // A bare parenthetical amount: "(£89)", "(2 hours)".
  cleaned = cleaned.replace(/\s*\([^)]*\)\s*$/, (match) =>
    containsMoney(match) || containsDuration(match) ? '' : match,
  )

  return cleaned.replace(/[\s,–—-]+$/, '')
}

function emptyToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

/** A vehicle older than 1900 or from the future is a transcription artefact. */
export function plausibleYear(year: number | null, now = new Date()): number | null {
  if (year === null || !Number.isInteger(year)) return null
  return year >= 1900 && year <= now.getFullYear() + 1 ? year : null
}

export function plausibleMileage(mileage: number | null): number | null {
  if (mileage === null || !Number.isInteger(mileage)) return null
  return mileage >= 0 && mileage <= 2_000_000 ? mileage : null
}
