import { and, asc, desc, eq, inArray, isNull, like, or, type SQL } from 'drizzle-orm'
import { db } from '../client'
import { newId, nowIso } from '../ids'
import { vehicleLabel, type VehicleLabel } from './vehicleRepo'
import {
  customer,
  invoice,
  job,
  partItem,
  vehicle,
  workItem,
  type Customer,
  type Invoice,
  type Job,
  type PartItem,
  type Vehicle,
  type WorkItem,
} from '../schema'

/**
 * Jobs and their line items.
 *
 * Every mutation here is a single synchronous write, which is what makes
 * "autosave on every field blur" viable — a crash can lose at most the field
 * currently being edited (docs/PRD.md §10).
 */

export type JobWithRelations = {
  job: Job
  customer: Customer | null
  vehicle: Vehicle | null
  workItems: WorkItem[]
  parts: PartItem[]
  invoice: Invoice | null
}

export type JobListRow = {
  job: Job
  customerName: string | null
  vehicleDescription: string | null
  /** How a job is actually recognised in a list — the car, then its plate. */
  vehicleLabel: VehicleLabel | null
  /** "Oil change · Front brake pads" — what a mechanic actually recognises a job by. */
  workSummary: string | null
  invoiceNumber: string | null
  /** Needed so a list row can mark the invoice paid without re-querying. */
  invoiceId: string | null
  invoiceTotalMinor: number | null
  paidAt: string | null
  /** Null for drafts and for invoices issued with no payment terms set. */
  dueAt: string | null
}

export function createDraftJob(defaultLabourRateMinor: number): Job {
  const timestamp = nowIso()
  const row = {
    id: newId(),
    customerId: null,
    vehicleId: null,
    type: 'invoice' as const,
    status: 'draft' as const,
    mileage: null,
    labourHoursCenti: 0,
    labourRateMinor: defaultLabourRateMinor,
    discountMinor: 0,
    notes: null,
    voiceTranscript: null,
    occurredAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  }

  db.insert(job).values(row).run()
  return row
}

export function getJob(id: string): JobWithRelations | null {
  const found = db
    .select()
    .from(job)
    .where(and(eq(job.id, id), isNull(job.deletedAt)))
    .limit(1)
    .all()[0]

  if (!found) return null

  return {
    job: found,
    customer: found.customerId
      ? (db.select().from(customer).where(eq(customer.id, found.customerId)).all()[0] ?? null)
      : null,
    vehicle: found.vehicleId
      ? (db.select().from(vehicle).where(eq(vehicle.id, found.vehicleId)).all()[0] ?? null)
      : null,
    workItems: listWorkItems(id),
    parts: listParts(id),
    invoice:
      db
        .select()
        .from(invoice)
        .where(and(eq(invoice.jobId, id), isNull(invoice.deletedAt)))
        .all()[0] ?? null,
  }
}

export function updateJob(id: string, patch: Partial<Job>): void {
  db.update(job)
    .set({ ...patch, updatedAt: nowIso() })
    .where(eq(job.id, id))
    .run()
}

export function deleteJob(id: string): void {
  const timestamp = nowIso()
  db.update(job)
    .set({ deletedAt: timestamp, updatedAt: timestamp })
    .where(eq(job.id, id))
    .run()
}

/** The most recent draft, offered as "Resume unfinished job?" on next launch. */
export function findUnfinishedDraft(): Job | null {
  return (
    db
      .select()
      .from(job)
      .where(and(eq(job.status, 'draft'), isNull(job.deletedAt)))
      .orderBy(desc(job.updatedAt))
      .limit(1)
      .all()[0] ?? null
  )
}

/**
 * The most recent draft that has real work in it, for the "resume unfinished
 * job?" offer on launch (docs/PRD.md §10).
 *
 * A draft with nothing in it is not unfinished work — it is a "New job" tapped
 * by accident. Offering to resume one of those trains the user to dismiss the
 * prompt, which is precisely how they would come to dismiss the one that
 * mattered after a crash on a driveway.
 */
export function findResumableDraft(): JobListRow | null {
  const drafts = selectJobRows(eq(job.status, 'draft'), 5)

  return (
    drafts.find(
      (row) =>
        row.customerName !== null ||
        row.vehicleDescription !== null ||
        row.workSummary !== null ||
        row.job.labourHoursCenti > 0,
    ) ?? null
  )
}

/**
 * Shared shape for every job list: the job, who and what it was for, and the
 * invoice if one has been issued. Newest first.
 */
function selectJobRows(filter?: SQL, limit?: number): JobListRow[] {
  const query = db
    .select({
      job,
      customerName: customer.name,
      year: vehicle.year,
      make: vehicle.make,
      model: vehicle.model,
      plate: vehicle.plate,
      invoiceNumber: invoice.number,
      invoiceId: invoice.id,
      invoiceTotalMinor: invoice.totalMinor,
      paidAt: invoice.paidAt,
      dueAt: invoice.dueAt,
    })
    .from(job)
    .leftJoin(customer, eq(customer.id, job.customerId))
    .leftJoin(vehicle, eq(vehicle.id, job.vehicleId))
    .leftJoin(invoice, and(eq(invoice.jobId, job.id), isNull(invoice.deletedAt)))
    .where(filter ? and(filter, isNull(job.deletedAt)) : isNull(job.deletedAt))
    .orderBy(desc(job.occurredAt))

  const rows = limit === undefined ? query.all() : query.limit(limit).all()
  if (rows.length === 0) return []

  // Work items for every listed job in one query rather than one per row.
  const items = db
    .select()
    .from(workItem)
    .where(inArray(workItem.jobId, rows.map((row) => row.job.id)))
    .orderBy(asc(workItem.sortOrder))
    .all()

  const summaries = new Map<string, string[]>()
  for (const item of items) {
    const description = item.description.trim()
    if (description === '') continue
    const existing = summaries.get(item.jobId)
    if (existing) existing.push(description)
    else summaries.set(item.jobId, [description])
  }

  return rows.map((row) => toListRow(row, summaries.get(row.job.id) ?? []))
}

export function listRecentJobs(limit = 50): JobListRow[] {
  return selectJobRows(undefined, limit)
}

/**
 * Finds a job by anything the user is likely to remember about it.
 *
 * Invoice number is in here because that is the reference a customer quotes
 * back ("I'm calling about INV-0042") and, until now, the one thing in the app
 * that could not be looked up. Date is matched as a `YYYY-MM-DD` prefix, so
 * typing `2026-08` returns that month's work.
 *
 * `LIKE` is enough at this scale: a busy tradesperson does a few hundred jobs
 * a year, and every column matched here is indexed or joined on one.
 */
export function searchJobs(query: string, limit = 50): JobListRow[] {
  const trimmed = query.trim()
  if (trimmed === '') return listRecentJobs(limit)

  const pattern = `%${trimmed}%`
  return selectJobRows(
    or(
      like(invoice.number, pattern),
      like(customer.name, pattern),
      like(vehicle.make, pattern),
      like(vehicle.model, pattern),
      like(vehicle.plate, pattern),
      like(job.occurredAt, `${trimmed}%`),
    ),
    limit,
  )
}

/** Service history — the reason a mechanic opens a vehicle at all. */
export function listJobsForVehicle(vehicleId: string): JobListRow[] {
  return selectJobRows(eq(job.vehicleId, vehicleId))
}

export function listJobsForCustomer(customerId: string): JobListRow[] {
  return selectJobRows(eq(job.customerId, customerId))
}

type RawListRow = {
  job: Job
  customerName: string | null
  year: number | null
  make: string | null
  model: string | null
  plate: string | null
  invoiceNumber: string | null
  invoiceId: string | null
  invoiceTotalMinor: number | null
  paidAt: string | null
  dueAt: string | null
}

function toListRow(row: RawListRow, workItems: string[]): JobListRow {
  const description = [row.year?.toString(), row.make, row.model].filter(Boolean).join(' ')
  return {
    job: row.job,
    customerName: row.customerName,
    vehicleDescription: description || null,
    vehicleLabel: vehicleLabel({ make: row.make, model: row.model, plate: row.plate }),
    workSummary: workItems.length > 0 ? workItems.join(' · ') : null,
    invoiceNumber: row.invoiceNumber,
    invoiceId: row.invoiceId,
    invoiceTotalMinor: row.invoiceTotalMinor,
    paidAt: row.paidAt,
    dueAt: row.dueAt,
  }
}

// ---------------------------------------------------------------- work items

export function listWorkItems(jobId: string): WorkItem[] {
  return db
    .select()
    .from(workItem)
    .where(eq(workItem.jobId, jobId))
    .orderBy(asc(workItem.sortOrder))
    .all()
}

export function addWorkItem(
  jobId: string,
  description: string,
  fromVoice = false,
): WorkItem {
  const existing = listWorkItems(jobId)
  const row = {
    id: newId(),
    jobId,
    description,
    fromVoice,
    sortOrder: existing.length,
  }

  db.insert(workItem).values(row).run()
  touchJob(jobId)
  return row
}

export function updateWorkItem(id: string, description: string, jobId: string): void {
  db.update(workItem).set({ description }).where(eq(workItem.id, id)).run()
  touchJob(jobId)
}

export function removeWorkItem(id: string, jobId: string): void {
  db.delete(workItem).where(eq(workItem.id, id)).run()
  touchJob(jobId)
}

// ---------------------------------------------------------------- part items

export function listParts(jobId: string): PartItem[] {
  return db
    .select()
    .from(partItem)
    .where(eq(partItem.jobId, jobId))
    .orderBy(asc(partItem.sortOrder))
    .all()
}

export function addPart(
  jobId: string,
  values: { description: string; quantityCenti?: number; unitCostMinor?: number },
): PartItem {
  const existing = listParts(jobId)
  const row = {
    id: newId(),
    jobId,
    description: values.description,
    quantityCenti: values.quantityCenti ?? 100,
    unitCostMinor: values.unitCostMinor ?? 0,
    sortOrder: existing.length,
  }

  db.insert(partItem).values(row).run()
  touchJob(jobId)
  return row
}

export function updatePart(
  id: string,
  jobId: string,
  patch: Partial<Pick<PartItem, 'description' | 'quantityCenti' | 'unitCostMinor'>>,
): void {
  db.update(partItem).set(patch).where(eq(partItem.id, id)).run()
  touchJob(jobId)
}

export function removePart(id: string, jobId: string): void {
  db.delete(partItem).where(eq(partItem.id, id)).run()
  touchJob(jobId)
}

/** Keeps `updatedAt` meaningful so "resume unfinished job" picks the real one. */
function touchJob(jobId: string): void {
  db.update(job).set({ updatedAt: nowIso() }).where(eq(job.id, jobId)).run()
}
