/**
 * Content validation for voice extraction results.
 *
 * The JSON schema constrains the *shape* of the model's output; this constrains
 * the *content*.
 *
 * **On money and hours.** Voice used to return neither, on the reasoning that a
 * misheard "seventy-five" becomes a wrong bill. The real hazard in that story
 * was never the number — it was the *silence*: a figure appearing in a field
 * nobody looked at. Since 2026-09-19 the extractor may propose `labourHours`
 * and `labourRate`, and the app must put them in front of the user for explicit
 * confirmation before they touch the job. Proposed, never applied.
 *
 * Two guarantees still hold here, and both matter:
 *
 *   - A price or duration is still stripped out of **work item text**, so it
 *     cannot smuggle itself onto the invoice as prose that bypasses review.
 *   - Implausible figures are dropped rather than shown. A confirmation dialog
 *     offering "830 hours" trains people to dismiss it without reading, which
 *     would put the silence back.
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
  /**
   * Heard, not applied. Decimal hours as spoken ("two and a half" -> 2.5).
   * The app must confirm these with the user before they reach the job.
   */
  labourHours: number | null
  /** Heard, not applied. Per-hour amount in major units ("seventy five" -> 75). */
  labourRate: number | null
}

const MAX_WORK_ITEMS = 25

/**
 * Bounds for a figure worth showing someone.
 *
 * A single job note describing more than a full day of labour is a
 * transcription artefact far more often than it is a real job, and an hourly
 * rate in the thousands is never a mobile mechanic's. Dropping these matters
 * because the confirmation dialog only works while people read it — one
 * absurd number teaches them to dismiss it on sight.
 */
const MAX_LABOUR_HOURS = 24
const MAX_LABOUR_RATE = 1_000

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
    labourHours: plausibleAmount(result.labourHours ?? null, MAX_LABOUR_HOURS),
    labourRate: plausibleAmount(result.labourRate ?? null, MAX_LABOUR_RATE),
  }
}

/**
 * A positive, finite figure within a sane ceiling, or null.
 *
 * Deliberately permits decimals, unlike the year and mileage checks: 2.5 hours
 * and a rate of 62.50 are both ordinary. Zero is rejected because "zero hours"
 * is never something a tradesperson means to bill.
 */
export function plausibleAmount(value: number | null, max: number): number | null {
  if (value === null || typeof value !== 'number' || !Number.isFinite(value)) return null
  return value > 0 && value <= max ? value : null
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
