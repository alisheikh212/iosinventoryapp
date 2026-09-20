import { and, count, eq, gte, isNull } from 'drizzle-orm'
import { UserFacingError } from '@/errors'
import { dueDateFor } from '@/domain/due'
import { calculateTotals } from '@/domain/totals'
import { db } from '../client'
import { newId, nowIso } from '../ids'
import { invoice, job, type Business, type Invoice } from '../schema'
import { allocateInvoiceNumber } from './businessRepo'
import { getJob, type JobWithRelations } from './jobRepo'

/**
 * Invoices. Everything on this row is frozen at finalise — the document has
 * been sent to a third party, so later changes to the business profile, tax
 * rate or template must never rewrite what the customer received
 * (docs/DATA_MODEL.md).
 */

export class InvoiceError extends UserFacingError {}

/** The business fields copied onto the invoice at finalise. */
export type BusinessSnapshot = {
  name: string
  logoUri: string | null
  phone: string | null
  email: string | null
  address: string | null
  regionCode: string
  distanceUnit: 'mi' | 'km'
  taxNumber: string | null
  paymentBankDetails: string | null
  paymentLink: string | null
  paymentTerms: string | null
}

export function snapshotOf(current: Business): BusinessSnapshot {
  return {
    name: current.name,
    logoUri: current.logoUri,
    phone: current.phone,
    email: current.email,
    address: current.address,
    regionCode: current.regionCode,
    distanceUnit: current.distanceUnit,
    taxNumber: current.taxNumber,
    paymentBankDetails: current.paymentBankDetails,
    paymentLink: current.paymentLink,
    paymentTerms: current.paymentTerms,
  }
}

export function parseSnapshot(json: string): BusinessSnapshot {
  // Invoices finalised before payment details existed have snapshots without
  // those keys. A snapshot is frozen history and is never back-filled, so the
  // missing keys are normalised to null here rather than reaching a template as
  // `undefined` and rendering the word "undefined" on a customer's bill.
  const raw = JSON.parse(json) as Partial<BusinessSnapshot>
  return {
    ...raw,
    taxNumber: raw.taxNumber ?? null,
    paymentBankDetails: raw.paymentBankDetails ?? null,
    paymentLink: raw.paymentLink ?? null,
    paymentTerms: raw.paymentTerms ?? null,
  } as BusinessSnapshot
}

/**
 * The job exactly as it was billed.
 *
 * Everything the printed document says about the work, frozen at finalise.
 * The totals on the invoice row are a pure function of these fields, which is
 * what guarantees a reprint years later matches the figures the customer was
 * originally sent — even if the job, the customer's name or the vehicle has
 * been edited since.
 */
export type DocumentSnapshot = {
  customer: { name: string; phone: string | null; email: string | null } | null
  vehicle: {
    year: number | null
    make: string | null
    model: string | null
    plate: string | null
  } | null
  mileage: number | null
  workItems: string[]
  parts: { description: string; quantityCenti: number; unitCostMinor: number }[]
  labourHoursCenti: number
  labourRateMinor: number
  /** Nullable: invoices issued before discounts existed have none. */
  discountMinor: number | null
  notes: string | null
}

export function documentSnapshotOf(detail: JobWithRelations): DocumentSnapshot {
  return {
    customer: detail.customer
      ? {
          name: detail.customer.name,
          phone: detail.customer.phone,
          email: detail.customer.email,
        }
      : null,
    vehicle: detail.vehicle
      ? {
          year: detail.vehicle.year,
          make: detail.vehicle.make,
          model: detail.vehicle.model,
          plate: detail.vehicle.plate,
        }
      : null,
    mileage: detail.job.mileage,
    workItems: detail.workItems.map((item) => item.description),
    parts: detail.parts.map((part) => ({
      description: part.description,
      quantityCenti: part.quantityCenti,
      unitCostMinor: part.unitCostMinor,
    })),
    labourHoursCenti: detail.job.labourHoursCenti,
    labourRateMinor: detail.job.labourRateMinor,
    discountMinor: detail.job.discountMinor,
    notes: detail.job.notes,
  }
}

/** Null for invoices finalised before documents were snapshotted. */
export function parseDocumentSnapshot(json: string | null): DocumentSnapshot | null {
  return json === null ? null : (JSON.parse(json) as DocumentSnapshot)
}

/**
 * Turns a draft job into an invoice: computes totals, allocates the next
 * number, and freezes both onto the row. Idempotent — finalising an already
 * finalised job returns the existing invoice rather than burning a number.
 */
export function finaliseJob(jobId: string, business: Business): Invoice {
  const existing = getInvoiceForJob(jobId)
  if (existing) return existing

  const detail = getJob(jobId)
  if (!detail) throw new InvoiceError('That job no longer exists.')

  const totals = calculateTotals({
    parts: detail.parts.map((part) => ({
      quantityCenti: part.quantityCenti,
      unitCostMinor: part.unitCostMinor,
    })),
    labourHoursCenti: detail.job.labourHoursCenti,
    labourRateMinor: detail.job.labourRateMinor,
    discountMinor: detail.job.discountMinor,
    taxEnabled: business.taxEnabled,
    taxRateBps: business.taxRateBps,
  })

  const timestamp = nowIso()
  // Frozen now, from the terms in force at this moment. Changing the terms
  // later must not move a deadline the customer has already been given.
  const due = dueDateFor(new Date(timestamp), business.paymentTermsDays)

  const row = {
    id: newId(),
    jobId,
    number: allocateInvoiceNumber(business),
    issuedAt: timestamp,
    dueAt: due ? due.toISOString() : null,

    subtotalMinor: totals.subtotalMinor,
    taxMinor: totals.taxMinor,
    totalMinor: totals.totalMinor,

    currencyCode: business.currencyCode,
    taxRateBps: business.taxEnabled ? business.taxRateBps : 0,
    taxLabel: business.taxLabel,
    templateId: business.templateId,
    businessSnapshotJson: JSON.stringify(snapshotOf(business)),
    documentSnapshotJson: JSON.stringify(documentSnapshotOf(detail)),

    paidAt: null,
    pdfUri: null,

    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  }

  db.insert(invoice).values(row).run()
  db.update(job).set({ status: 'finalised', updatedAt: timestamp }).where(eq(job.id, jobId)).run()

  return row
}

export function getInvoiceForJob(jobId: string): Invoice | null {
  return (
    db
      .select()
      .from(invoice)
      .where(and(eq(invoice.jobId, jobId), isNull(invoice.deletedAt)))
      .limit(1)
      .all()[0] ?? null
  )
}

export function getInvoice(id: string): Invoice | null {
  return (
    db
      .select()
      .from(invoice)
      .where(and(eq(invoice.id, id), isNull(invoice.deletedAt)))
      .limit(1)
      .all()[0] ?? null
  )
}

/** The PDF is regenerable, so this is a cache pointer rather than the record. */
export function setInvoicePdfUri(id: string, pdfUri: string): void {
  db.update(invoice)
    .set({ pdfUri, updatedAt: nowIso() })
    .where(eq(invoice.id, id))
    .run()
}

/**
 * Changes the design an issued invoice renders in.
 *
 * This is presentation only — nothing here touches the frozen totals or the
 * business snapshot, so the rule that an invoice is never recomputed from live
 * data still holds. The cached PDF is dropped because it was rendered with the
 * previous template, and sharing it would send the design the user just
 * rejected.
 */
export function setInvoiceTemplate(id: string, templateId: string): void {
  db.update(invoice)
    .set({ templateId, pdfUri: null, updatedAt: nowIso() })
    .where(eq(invoice.id, id))
    .run()
}

export function setInvoicePaid(id: string, paid: boolean): void {
  const timestamp = nowIso()
  db.update(invoice)
    .set({ paidAt: paid ? timestamp : null, updatedAt: timestamp })
    .where(eq(invoice.id, id))
    .run()
}

/**
 * Free-tier allowance, counted locally so it works offline.
 *
 * Deleted invoices still count — otherwise the limit is bypassed by deleting
 * and re-issuing (docs/DATA_MODEL.md).
 */
export function countInvoicesThisMonth(now = new Date()): number {
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()

  const result = db
    .select({ value: count() })
    .from(invoice)
    .where(gte(invoice.issuedAt, startOfMonth))
    .all()[0]

  return result?.value ?? 0
}
