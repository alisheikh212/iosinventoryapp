import { regionCodeFromLocale } from '@/region/detect'
import { allRegions, FALLBACK_REGION, isSupportedRegion, regionFor, REGIONS } from '@/region/regions'

describe('regionFor', () => {
  it('returns the matching region', () => {
    expect(regionFor('GB').currencyCode).toBe('GBP')
    expect(regionFor('AU').taxLabel).toBe('GST')
    expect(regionFor('US').plateLabel).toBe('License Plate')
  })

  it('is case insensitive', () => {
    expect(regionFor('au').code).toBe('AU')
  })

  it('falls back rather than returning undefined', () => {
    expect(regionFor('ZZ')).toBe(FALLBACK_REGION)
    expect(regionFor(null)).toBe(FALLBACK_REGION)
    expect(regionFor(undefined)).toBe(FALLBACK_REGION)
  })
})

describe('region configuration integrity', () => {
  it('keys match their own code, so lookups cannot silently mismatch', () => {
    for (const [key, config] of Object.entries(REGIONS)) {
      expect(config.code).toBe(key)
    }
  })

  it('every region has a currency, tax label and plate label', () => {
    for (const config of allRegions()) {
      expect(config.currencyCode).toMatch(/^[A-Z]{3}$/)
      expect(config.taxLabel.length).toBeGreaterThan(0)
      expect(config.plateLabel.length).toBeGreaterThan(0)
    }
  })

  it('defaults tax to off everywhere — the user opts in', () => {
    for (const config of allRegions()) {
      expect(config.taxEnabledByDefault).toBe(false)
    }
  })

  it('uses Commonwealth spelling where the market expects it', () => {
    expect(REGIONS.GB.vocabulary.tire).toBe('tyre')
    expect(REGIONS.AU.vocabulary.hood).toBe('bonnet')
    expect(REGIONS.US.vocabulary.tyre).toBe('tire')
    expect(REGIONS.US.vocabulary.offside).toBe('driver side')
  })
})

describe('isSupportedRegion', () => {
  it('reports support accurately', () => {
    expect(isSupportedRegion('gb')).toBe(true)
    expect(isSupportedRegion('DE')).toBe(false)
  })
})

describe('regionCodeFromLocale', () => {
  it('extracts the region subtag', () => {
    expect(regionCodeFromLocale('en-GB')).toBe('GB')
    expect(regionCodeFromLocale('en_AU')).toBe('AU')
    expect(regionCodeFromLocale('en-Latn-NZ')).toBe('NZ')
  })

  it('returns null when there is no region subtag', () => {
    expect(regionCodeFromLocale('en')).toBeNull()
    expect(regionCodeFromLocale('')).toBeNull()
  })
})
