/**
 * Registration plate formatting.
 *
 * The plate is the app's primary identity anchor — it is how a mechanic
 * recognises a job, and it is the thing being matched against a windscreen —
 * so it is worth getting right rather than uppercasing and hoping.
 *
 * Pure, so the rules can be tested without a screen.
 */

/**
 * Current UK format: two letters, two digits, three letters. Matched without
 * the space so "AB12CDE" and "ab12 cde" both normalise to "AB12 CDE".
 */
const GB_CURRENT = /^([A-Z]{2}\d{2})\s*([A-Z]{3})$/

/** Tidies a plate for storage and comparison: uppercase, single spaces. */
export function normalisePlate(plate: string): string {
  return plate.trim().toUpperCase().replace(/\s+/g, ' ')
}

/**
 * A plate as it should be shown.
 *
 * Spacing is only *added* where the value clearly matches the current UK
 * format. Everything else is passed through as the user typed it, because
 * plate formats differ by country and inventing a space in the wrong place is
 * worse than showing none — an Irish plate reads `12-D-12345`, a Dutch one
 * `XX-99-XX`, and a confident reformat would mangle both.
 */
export function formatPlate(plate: string | null | undefined): string | null {
  if (!plate) return null

  const cleaned = normalisePlate(plate)
  if (cleaned === '') return null

  const gb = cleaned.match(GB_CURRENT)
  return gb ? `${gb[1]} ${gb[2]}` : cleaned
}

/**
 * Whether a plate is short enough to set at full size.
 *
 * A chip that shrinks its text to fit stops being scannable, which is the
 * only reason it exists. Callers use this to step the size down rather than
 * squeezing the glyphs.
 */
export function isLongPlate(plate: string | null | undefined): boolean {
  const formatted = formatPlate(plate)
  return formatted !== null && formatted.length > 9
}
