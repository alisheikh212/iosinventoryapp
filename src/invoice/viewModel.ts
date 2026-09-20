import { formatHours, formatMoney } from '@/domain/money'
import { calculateTotals, partLineTotalMinor, type PartLine } from '@/domain/totals'

/**
 * Turns a job into everything a template needs to render, with every value
 * already formatted. Templates do no arithmetic and no formatting — they place
 * strings. That keeps the numbers testable without a simulator and means a
 * template bug can never become a billing bug.
 *
 * Pure: no React, no database, no file system.
 */

export type InvoiceBusiness = {
  name: string
  logoDataUri: string | null
  phone: string | null
  email: string | null
  address: string | null
  currencyCode: string
  taxEnabled: boolean
  taxRateBps: number
  taxLabel: string
  /** The trader's own registration number, e.g. a UK VAT number. */
  taxNumber: string | null
  bankDetails: string | null
  paymentLink: string | null
  paymentTerms: string | null
  distanceUnit: 'mi' | 'km'
  plateLabel: string
}

export type InvoiceJobInput = {
  number: string
  issuedAt: Date
  /** When payment falls due, or null when no terms were set at finalise. */
  dueAt?: Date | null
  customer: { name: string; phone: string | null; email: string | null } | null
  vehicle: {
    year: number | null
    make: string | null
    model: string | null
    plate: string | null
  } | null
  mileage: number | null
  workItems: string[]
  parts: (PartLine & { description: string })[]
  labourHoursCenti: number
  labourRateMinor: number
  discountMinor?: number | null
  notes: string | null
  signatureSvgPath: string | null
  signedName: string | null
  photoDataUris: string[]
  includePhotos: boolean
  /** Free tier only. The single organic distribution channel (PRD §2). */
  showMadeWithFooter: boolean
}

export type InvoiceViewModel = {
  number: string
  issuedDate: string
  /** Formatted due date, or null when the invoice carries no deadline. */
  dueDate: string | null
  /**
   * The issue date as `YYYY-MM-DD`, for the PDF filename.
   *
   * Deliberately not locale-formatted: it exists to sort chronologically in a
   * file list, which `12 Aug 2026` does not.
   */
  issuedIso: string
  business: {
    name: string
    logoDataUri: string | null
    contactLines: string[]
    addressLines: string[]
    /** Rendered as "VAT 123 4567 89" — already labelled, ready to print. */
    taxNumberLine: string | null
  }
  /**
   * How to pay. Null when the trader has filled none of it in, so a template
   * can omit the whole block rather than print an empty heading.
   */
  payment: {
    bankLines: string[]
    link: string | null
    terms: string | null
  } | null
  customer: { name: string; contactLines: string[] } | null
  vehicle: { description: string; plateLabel: string; plate: string | null } | null
  mileage: string | null
  workItems: string[]
  parts: { description: string; quantity: string; unitCost: string; total: string }[]
  labour: { hours: string; rate: string; total: string } | null
  totals: {
    partsSubtotal: string
    labour: string
    /** Pre-formatted and already negative, or null when there was no discount. */
    discount: string | null
    subtotal: string
    tax: { label: string; rate: string; amount: string } | null
    total: string
  }
  notes: string | null
  signature: { svgPath: string; name: string | null } | null
  photoDataUris: string[]
  showMadeWithFooter: boolean
}

export function buildInvoiceViewModel(
  job: InvoiceJobInput,
  business: InvoiceBusiness,
  locale?: string,
): InvoiceViewModel {
  const currency = business.currencyCode
  const money = (minor: number) => formatMoney(minor, currency, locale)

  const totals = calculateTotals({
    parts: job.parts,
    labourHoursCenti: job.labourHoursCenti,
    labourRateMinor: job.labourRateMinor,
    discountMinor: job.discountMinor ?? 0,
    taxEnabled: business.taxEnabled,
    taxRateBps: business.taxRateBps,
  })

  const hasLabour = job.labourHoursCenti > 0 && job.labourRateMinor > 0

  return {
    number: job.number,
    issuedDate: formatDate(job.issuedAt, locale),
    // The stored instant is the first moment *after* the due day, so the date
    // the customer should see is the day before it. Printing the boundary
    // itself would tell them they have a day longer than they do.
    dueDate: job.dueAt ? formatDate(new Date(job.dueAt.getTime() - 86_400_000), locale) : null,
    issuedIso: isoDate(job.issuedAt),

    business: {
      name: business.name,
      logoDataUri: business.logoDataUri,
      contactLines: compact([business.phone, business.email]),
      addressLines: splitLines(business.address),
      taxNumberLine: business.taxNumber?.trim()
        ? `${business.taxLabel} ${business.taxNumber.trim()}`
        : null,
    },

    payment: buildPayment(business),

    customer: job.customer
      ? {
          name: job.customer.name,
          contactLines: compact([job.customer.phone, job.customer.email]),
        }
      : null,

    vehicle: job.vehicle
      ? {
          description: describeVehicle(job.vehicle),
          plateLabel: business.plateLabel,
          plate: job.vehicle.plate,
        }
      : null,

    mileage:
      job.mileage === null
        ? null
        : `${job.mileage.toLocaleString(locale)} ${business.distanceUnit}`,

    workItems: job.workItems.filter((item) => item.trim() !== ''),

    parts: job.parts.map((part) => ({
      description: part.description,
      quantity: formatQuantity(part.quantityCenti),
      unitCost: money(part.unitCostMinor),
      total: money(partLineTotalMinor(part)),
    })),

    labour: hasLabour
      ? {
          hours: formatHours(job.labourHoursCenti),
          rate: money(job.labourRateMinor),
          total: money(totals.labourMinor),
        }
      : null,

    totals: {
      partsSubtotal: money(totals.partsSubtotalMinor),
      labour: money(totals.labourMinor),
      // Null rather than "£0.00" so a template writes one `if` and an
      // undiscounted invoice — which is nearly all of them — shows no line.
      discount: totals.discountMinor > 0 ? `-${money(totals.discountMinor)}` : null,
      subtotal: money(totals.subtotalMinor),
      tax: business.taxEnabled
        ? {
            label: business.taxLabel,
            rate: formatTaxRate(business.taxRateBps),
            amount: money(totals.taxMinor),
          }
        : null,
      total: money(totals.totalMinor),
    },

    notes: job.notes?.trim() || null,

    signature: job.signatureSvgPath
      ? { svgPath: job.signatureSvgPath, name: job.signedName }
      : null,

    // Photos are excluded from the invoice unless the business has opted in
    // (PRD §5) — a six-photo invoice is megabytes and WhatsApp mangles it.
    photoDataUris: job.includePhotos ? job.photoDataUris : [],

    showMadeWithFooter: job.showMadeWithFooter,
  }
}

function describeVehicle(vehicle: {
  year: number | null
  make: string | null
  model: string | null
}): string {
  return compact([vehicle.year?.toString() ?? null, vehicle.make, vehicle.model]).join(' ')
}

function formatQuantity(quantityCenti: number): string {
  const quantity = quantityCenti / 100
  return Number.isInteger(quantity) ? String(quantity) : quantity.toFixed(2)
}

/** 2000 bps -> "20%", 825 bps -> "8.25%". */
/** Local calendar date as `YYYY-MM-DD` — not `toISOString`, which is UTC and
 * can name the wrong day for a job finished late in the evening. */
function isoDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function formatTaxRate(bps: number): string {
  const percent = bps / 100
  return `${Number.isInteger(percent) ? percent : Number(percent.toFixed(2))}%`
}

function formatDate(date: Date, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function compact(values: (string | null | undefined)[]): string[] {
  return values.filter((value): value is string => Boolean(value && value.trim() !== ''))
}

function splitLines(value: string | null): string[] {
  if (!value) return []
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
}

/**
 * The pay-me block, or null when there is nothing to say.
 *
 * Returning null rather than an object of empty strings is what lets every
 * template write one `if` instead of three, and is why an invoice from a trader
 * who has not filled this in looks finished rather than half-filled.
 */
function buildPayment(business: InvoiceBusiness): InvoiceViewModel['payment'] {
  const bankLines = splitLines(business.bankDetails)
  const link = business.paymentLink?.trim() || null
  const terms = business.paymentTerms?.trim() || null

  if (bankLines.length === 0 && !link && !terms) return null
  return { bankLines, link, terms }
}
