import { and, desc, eq, inArray, isNull, like, or } from 'drizzle-orm'
import { findCustomerByName } from '../../domain/customerName'
import { db } from '../client'
import { newId, nowIso } from '../ids'
import { customer, invoice, job, vehicle, type Customer } from '../schema'

/**
 * Customers and their vehicles. Search matches the plate as well as the name,
 * because "that black Transit, AB18 something" is how a mechanic actually
 * remembers a job.
 */

export type CustomerDraft = {
  name: string
  phone?: string | null
  email?: string | null
  notes?: string | null
}

export function listCustomers(): Customer[] {
  return db
    .select()
    .from(customer)
    .where(isNull(customer.deletedAt))
    .orderBy(customer.name)
    .all()
}

export function getCustomer(id: string): Customer | null {
  return (
    db
      .select()
      .from(customer)
      .where(and(eq(customer.id, id), isNull(customer.deletedAt)))
      .limit(1)
      .all()[0] ?? null
  )
}

/** Matches customer name, or the make/model/plate of any of their vehicles. */
export function searchCustomers(query: string): Customer[] {
  const trimmed = query.trim()
  if (trimmed === '') return listCustomers()
  const pattern = `%${trimmed}%`

  return db
    .selectDistinct({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      notes: customer.notes,
      createdAt: customer.createdAt,
      updatedAt: customer.updatedAt,
      deletedAt: customer.deletedAt,
    })
    .from(customer)
    .leftJoin(
      vehicle,
      and(eq(vehicle.customerId, customer.id), isNull(vehicle.deletedAt)),
    )
    .where(
      and(
        isNull(customer.deletedAt),
        or(
          like(customer.name, pattern),
          like(customer.phone, pattern),
          like(vehicle.plate, pattern),
          like(vehicle.make, pattern),
          like(vehicle.model, pattern),
        ),
      ),
    )
    .orderBy(customer.name)
    .all()
}

export function createCustomer(draft: CustomerDraft): Customer {
  const timestamp = nowIso()
  const row = {
    id: newId(),
    name: draft.name.trim(),
    phone: draft.phone?.trim() || null,
    email: draft.email?.trim() || null,
    notes: draft.notes?.trim() || null,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  }

  db.insert(customer).values(row).run()
  return row
}

/**
 * An existing, non-deleted customer with this name, or null.
 *
 * The comparison is exact after normalisation — see `findCustomerByName` in
 * `src/domain/customerName.ts` for why the bar is set there and not lower.
 *
 * Matching happens in TypeScript rather than in the WHERE clause on purpose.
 * SQLite's `LIKE` folds case for ASCII only, so it would quietly treat "Ümit"
 * and "ümit" as different people while treating "umit" and "UMIT" as the same
 * one — the rule would then depend on the alphabet the customer's name happens
 * to be written in. One tradesperson's customer list is small enough that
 * reading it is not worth a subtle rule.
 */
export function findCustomerNamed(name: string): Customer | null {
  return findCustomerByName(listCustomers(), name)
}

/**
 * The customer with this name, reused if they are already on file and created
 * otherwise.
 *
 * This is what the voice flow and any other "I only know the name" caller
 * should use. Calling `createCustomer` there logged a second job for a repeat
 * customer against a brand new row: a duplicate in the Customers list, a split
 * history, and a duplicated vocabulary hint handed back to the voice extractor,
 * which made the *next* job that bit more likely to go wrong too.
 *
 * Only the name is matched on, and nothing on an existing customer is
 * overwritten — a saved phone number or note outranks anything inferred from a
 * spoken sentence.
 */
export function findOrCreateCustomer(draft: CustomerDraft): Customer {
  return findCustomerNamed(draft.name) ?? createCustomer(draft)
}

export function updateCustomer(id: string, patch: Partial<CustomerDraft>): void {
  db.update(customer)
    .set({ ...patch, updatedAt: nowIso() })
    .where(eq(customer.id, id))
    .run()
}

/**
 * Soft delete. Jobs and invoices keep their customer reference so historical
 * invoices remain exactly as the customer received them.
 */
export function deleteCustomer(id: string): void {
  const timestamp = nowIso()
  db.update(customer)
    .set({ deletedAt: timestamp, updatedAt: timestamp })
    .where(eq(customer.id, id))
    .run()
  db.update(vehicle)
    .set({ deletedAt: timestamp, updatedAt: timestamp })
    .where(eq(vehicle.customerId, id))
    .run()
}

export type CustomerSummary = {
  customer: Customer
  vehicleCount: number
  /** Most recently updated vehicle, for the subtitle. */
  leadVehicle: string | null
  /** That vehicle's plate, so the list can be scanned by car. */
  leadPlate: string | null
  /** Unpaid invoice total across all their jobs. Zero when they owe nothing. */
  outstandingMinor: number
}

/**
 * Customers with a one-line vehicle summary, in a single pass.
 *
 * Built here rather than in the list row so the screen does not issue a query
 * per rendered row.
 */
export function listCustomerSummaries(query = ''): CustomerSummary[] {
  const matches = query.trim() === '' ? listCustomers() : searchCustomers(query)
  if (matches.length === 0) return []

  const ids = matches.map((row) => row.id)
  const vehicles = db
    .select()
    .from(vehicle)
    .where(and(inArray(vehicle.customerId, ids), isNull(vehicle.deletedAt)))
    .orderBy(desc(vehicle.updatedAt))
    .all()

  const byCustomer = new Map<string, typeof vehicles>()
  for (const row of vehicles) {
    const existing = byCustomer.get(row.customerId)
    if (existing) existing.push(row)
    else byCustomer.set(row.customerId, [row])
  }

  // One aggregate for every listed customer rather than a query per row.
  const owed = new Map<string, number>()
  const unpaid = db
    .select({ customerId: job.customerId, totalMinor: invoice.totalMinor })
    .from(invoice)
    .innerJoin(job, eq(job.id, invoice.jobId))
    .where(
      and(
        isNull(invoice.deletedAt),
        isNull(invoice.paidAt),
        inArray(job.customerId, ids),
      ),
    )
    .all()

  for (const row of unpaid) {
    if (!row.customerId) continue
    owed.set(row.customerId, (owed.get(row.customerId) ?? 0) + row.totalMinor)
  }

  return matches.map((row) => {
    const owned = byCustomer.get(row.id) ?? []
    const lead = owned[0]
    return {
      customer: row,
      vehicleCount: owned.length,
      leadVehicle: lead
        ? [lead.year?.toString(), lead.make, lead.model].filter(Boolean).join(' ') || null
        : null,
      leadPlate: lead?.plate ?? null,
      outstandingMinor: owed.get(row.id) ?? 0,
    }
  })
}

/** Most recently used customers, for the top of the picker on a new job. */
export function recentCustomers(limit = 5): Customer[] {
  return db
    .select()
    .from(customer)
    .where(isNull(customer.deletedAt))
    .orderBy(desc(customer.updatedAt))
    .limit(limit)
    .all()
}
