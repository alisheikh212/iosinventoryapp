import type { DecimalSeparator } from '@/domain/money'

/**
 * Region drives currency, tax defaults, distance units, the words shown in the
 * UI, and the vocabulary the voice extractor normalises towards. It is
 * auto-detected from device locale at first launch and stored on the business
 * record, where the user can change it.
 *
 * `taxRateBps` is a sensible starting default, not a compliance statement —
 * the user can change it and can switch tax off entirely.
 */

export type RegionConfig = {
  code: string
  label: string
  currencyCode: string
  decimalSeparator: DecimalSeparator
  distanceUnit: 'mi' | 'km'
  taxEnabledByDefault: boolean
  taxRateBps: number
  taxLabel: string
  /** What this market calls a vehicle registration. */
  plateLabel: string
  /** Preferred spellings, used to normalise voice output for this market. */
  vocabulary: Record<string, string>
}

const COMMONWEALTH_VOCABULARY: Record<string, string> = {
  tire: 'tyre',
  tires: 'tyres',
  hood: 'bonnet',
  trunk: 'boot',
  windshield: 'windscreen',
  gas: 'petrol',
  wrench: 'spanner',
  muffler: 'exhaust',
  rotor: 'disc',
  rotors: 'discs',
}

const US_VOCABULARY: Record<string, string> = {
  tyre: 'tire',
  tyres: 'tires',
  bonnet: 'hood',
  boot: 'trunk',
  windscreen: 'windshield',
  petrol: 'gas',
  spanner: 'wrench',
  offside: 'driver side',
  nearside: 'passenger side',
}

export const REGIONS: Record<string, RegionConfig> = {
  GB: {
    code: 'GB',
    label: 'United Kingdom',
    currencyCode: 'GBP',
    decimalSeparator: '.',
    distanceUnit: 'mi',
    taxEnabledByDefault: false,
    taxRateBps: 2000,
    taxLabel: 'VAT',
    plateLabel: 'Registration',
    vocabulary: COMMONWEALTH_VOCABULARY,
  },
  IE: {
    code: 'IE',
    label: 'Ireland',
    currencyCode: 'EUR',
    decimalSeparator: '.',
    distanceUnit: 'km',
    taxEnabledByDefault: false,
    taxRateBps: 2300,
    taxLabel: 'VAT',
    plateLabel: 'Registration',
    vocabulary: COMMONWEALTH_VOCABULARY,
  },
  US: {
    code: 'US',
    label: 'United States',
    currencyCode: 'USD',
    decimalSeparator: '.',
    distanceUnit: 'mi',
    taxEnabledByDefault: false,
    taxRateBps: 0,
    taxLabel: 'Sales Tax',
    plateLabel: 'License Plate',
    vocabulary: US_VOCABULARY,
  },
  AU: {
    code: 'AU',
    label: 'Australia',
    currencyCode: 'AUD',
    decimalSeparator: '.',
    distanceUnit: 'km',
    taxEnabledByDefault: false,
    taxRateBps: 1000,
    taxLabel: 'GST',
    plateLabel: 'Rego',
    vocabulary: COMMONWEALTH_VOCABULARY,
  },
  NZ: {
    code: 'NZ',
    label: 'New Zealand',
    currencyCode: 'NZD',
    decimalSeparator: '.',
    distanceUnit: 'km',
    taxEnabledByDefault: false,
    taxRateBps: 1500,
    taxLabel: 'GST',
    plateLabel: 'Rego',
    vocabulary: COMMONWEALTH_VOCABULARY,
  },
  CA: {
    code: 'CA',
    label: 'Canada',
    currencyCode: 'CAD',
    decimalSeparator: '.',
    distanceUnit: 'km',
    taxEnabledByDefault: false,
    taxRateBps: 500,
    taxLabel: 'GST',
    plateLabel: 'License Plate',
    vocabulary: US_VOCABULARY,
  },
  ZA: {
    code: 'ZA',
    label: 'South Africa',
    currencyCode: 'ZAR',
    decimalSeparator: '.',
    distanceUnit: 'km',
    taxEnabledByDefault: false,
    taxRateBps: 1500,
    taxLabel: 'VAT',
    plateLabel: 'Registration',
    vocabulary: COMMONWEALTH_VOCABULARY,
  },
}

export const FALLBACK_REGION = REGIONS.GB

export function regionFor(code: string | null | undefined): RegionConfig {
  if (!code) return FALLBACK_REGION
  return REGIONS[code.toUpperCase()] ?? FALLBACK_REGION
}

export function isSupportedRegion(code: string): boolean {
  return code.toUpperCase() in REGIONS
}

export function allRegions(): RegionConfig[] {
  return Object.values(REGIONS).sort((a, b) => a.label.localeCompare(b.label))
}
