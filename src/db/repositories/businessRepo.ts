import { eq } from 'drizzle-orm'
import { detectRegion } from '@/region/detect'
import { regionFor } from '@/region/regions'
import { db } from '../client'
import { newId, nowIso } from '../ids'
import { business, invoice, type Business } from '../schema'

/**
 * The business is a single row, created lazily the first time the user
 * generates an invoice — not during onboarding. A settings wizard before any
 * value has been delivered is where installs die (docs/PRD.md §5).
 */

export type BusinessDraft = {
  name: string
  phone?: string | null
  email?: string | null
  address?: string | null
  logoUri?: string | null
  regionCode?: string
}

export function getBusiness(): Business | null {
  return db.select().from(business).limit(1).all()[0] ?? null
}

/**
 * Creates the business row from the minimum the user typed, filling currency,
 * tax label and distance unit from the detected region so they never see a
 * country picker.
 */
export function createBusiness(draft: BusinessDraft): Business {
  const region = draft.regionCode ? regionFor(draft.regionCode) : detectRegion()
  const timestamp = nowIso()

  const row = {
    id: newId(),
    name: draft.name.trim(),
    logoUri: draft.logoUri ?? null,
    phone: draft.phone ?? null,
    email: draft.email ?? null,
    address: draft.address ?? null,

    regionCode: region.code,
    currencyCode: region.currencyCode,
    distanceUnit: region.distanceUnit,

    taxEnabled: region.taxEnabledByDefault,
    taxRateBps: region.taxRateBps,
    taxLabel: region.taxLabel,

    defaultLabourRateMinor: 0,
    invoicePrefix: 'INV-',
    nextInvoiceNumber: 1,
    templateId: 'classic',
    includePhotosOnInvoice: false,

    createdAt: timestamp,
    updatedAt: timestamp,
  }

  db.insert(business).values(row).run()
  return row as Business
}

export function updateBusiness(id: string, patch: Partial<Business>): void {
  db.update(business)
    .set({ ...patch, updatedAt: nowIso() })
    .where(eq(business.id, id))
    .run()
}

/**
 * Allocates the next invoice number and advances the counter.
 *
 * Called only at finalise, never at draft creation — otherwise abandoned drafts
 * burn numbers and leave gaps in the sequence, which looks unprofessional and
 * invites questions at tax time (docs/PRD.md §5).
 */
/**
 * The next unused invoice number, advancing the counter as it goes.
 *
 * The counter alone is not enough to guarantee uniqueness, because the prefix
 * is editable. A user who switches from `INV-` to `JOB-` and later switches
 * back lands on numbers that already exist, and `invoice.number` is uniquely
 * indexed — the insert then fails with a raw SQLite constraint error at the
 * exact moment they are trying to bill someone. Skipping past numbers already
 * taken keeps the sequence valid and the failure impossible.
 */
export function allocateInvoiceNumber(current: Business): string {
  let counter = current.nextInvoiceNumber
  let number = format(current.invoicePrefix, counter)

  while (invoiceNumberExists(number)) {
    counter += 1
    number = format(current.invoicePrefix, counter)
  }

  db.update(business)
    .set({ nextInvoiceNumber: counter + 1, updatedAt: nowIso() })
    .where(eq(business.id, current.id))
    .run()

  return number
}

function format(prefix: string, counter: number): string {
  return `${prefix}${String(counter).padStart(4, '0')}`
}

/** Deleted invoices count: their numbers were issued and must never be reused. */
function invoiceNumberExists(number: string): boolean {
  return (
    db.select({ id: invoice.id }).from(invoice).where(eq(invoice.number, number)).limit(1).all()
      .length > 0
  )
}
