import { FALLBACK_REGION, REGIONS, regionFor, type RegionConfig } from './regions'

/**
 * Detects the user's region from the device locale so the business sheet can
 * show a single pre-filled confirmation row rather than a country picker.
 * Handing a list of 200 countries to someone standing in the rain is the
 * wrong trade.
 *
 * Uses `Intl` rather than a native localization module — it is one value, and
 * a native dependency for it would be a liability rather than a shortcut
 * (docs/CONVENTIONS.md, dependency policy).
 */
export function detectRegion(): RegionConfig {
  return regionFor(detectRegionCode())
}

/** Returns a supported region code, or null when the device locale is unsupported. */
export function detectRegionCode(): string | null {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale
    const code = regionCodeFromLocale(locale)
    return code && code in REGIONS ? code : null
  } catch {
    // Intl is unavailable in some environments; the fallback is always a
    // valid, user-editable starting point.
    return null
  }
}

/** Extracts the region subtag from a BCP-47 tag: "en-GB" -> "GB", "en-Latn-AU" -> "AU". */
export function regionCodeFromLocale(locale: string): string | null {
  const subtags = locale.split(/[-_]/)
  for (const subtag of subtags.slice(1)) {
    if (/^[A-Za-z]{2}$/.test(subtag)) return subtag.toUpperCase()
  }
  return null
}

export { FALLBACK_REGION }
export type { RegionConfig }
