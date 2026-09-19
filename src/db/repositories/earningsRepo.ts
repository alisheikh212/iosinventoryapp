import { and, asc, desc, eq, gte, isNull, lt } from 'drizzle-orm'
import { db } from '../client'
import {
  buildBuckets,
  daysBetween,
  windowStart,
  type Granularity,
  type RevenueBucket,
} from '@/domain/earnings'
import { customer, invoice, job, vehicle } from '../schema'
import { vehicleLabel, type VehicleLabel } from './vehicleRepo'

/**
 * Reads for the Earnings screen.
 *
 * Everything here answers a question a self-employed tradesperson actually asks
 * — "am I busier than last month", "who still owes me", "what did I bill in
 * March" — rather than presenting a generic dashboard.
 *
 * Deleted invoices are excluded from every figure. A deleted invoice was never
 * money; it still counts towards the free-tier allowance elsewhere, but showing
 * it as revenue would overstate what the user earned.
 */

export type {
  Granularity,
  RevenueBucket,
} from '@/domain/earnings'

export type OutstandingInvoice = {
  id: string
  jobId: string
  number: string
  customerName: string | null
  issuedAt: string
  totalMinor: number
  /** The vehicle, or null when none was attached. */
  vehicleLabel: VehicleLabel | null
  /** Whole days since it was issued. */
  daysOutstanding: number
}

export type LedgerEntry = {
  id: string
  jobId: string
  number: string
  customerName: string | null
  issuedAt: string
  totalMinor: number
  vehicleLabel: VehicleLabel | null
  paid: boolean
}

export type EarningsTotals = {
  invoicedMinor: number
  paidMinor: number
  outstandingMinor: number
  invoiceCount: number
  currencyCode: string | null
}

/**
 * Revenue split into equal periods, oldest first.
 *
 * The SQL is only a window fetch; the bucketing itself lives in
 * `src/domain/earnings.ts` where it is pure and covered by tests, because every
 * bug in this kind of code is a date bug.
 */
export function revenueByPeriod(
  granularity: Granularity,
  periods: number,
  now = new Date(),
): RevenueBucket[] {
  const from = windowStart(granularity, periods, now)

  const rows = db
    .select({
      issuedAt: invoice.issuedAt,
      totalMinor: invoice.totalMinor,
      paidAt: invoice.paidAt,
    })
    .from(invoice)
    .where(and(isNull(invoice.deletedAt), gte(invoice.issuedAt, from.toISOString())))
    .all()

  return buildBuckets(
    rows.map((row) => ({
      issuedAt: row.issuedAt,
      totalMinor: row.totalMinor,
      paid: row.paidAt !== null,
    })),
    granularity,
    periods,
    now,
  )
}

// -------------------------------------------------------------- outstanding

/**
 * How to order the unpaid pile.
 *
 * `oldest` stays the default because the useful question is usually "what has
 * been sitting the longest", not "what did I send yesterday" — but chasing by
 * value is a real strategy too, and one big invoice is often worth more
 * attention than five small ones.
 *
 * There is deliberately no "by due date": the app has no due-date field. Terms
 * are free text on the business, so nothing here knows when a given invoice is
 * actually due, and inventing an order from the issue date while labelling it
 * "due" would be a confident lie about money.
 */
export type OutstandingSort = 'oldest' | 'newest' | 'highest' | 'lowest'

const SORTS: Record<OutstandingSort, (a: OutstandingInvoice, b: OutstandingInvoice) => number> = {
  oldest: (a, b) => a.issuedAt.localeCompare(b.issuedAt),
  newest: (a, b) => b.issuedAt.localeCompare(a.issuedAt),
  highest: (a, b) => b.totalMinor - a.totalMinor || a.issuedAt.localeCompare(b.issuedAt),
  lowest: (a, b) => a.totalMinor - b.totalMinor || a.issuedAt.localeCompare(b.issuedAt),
}

/**
 * Unpaid invoices, ordered as asked.
 *
 * Sorted in TypeScript rather than SQL because the set is one tradesperson's
 * unpaid pile — tens of rows, not thousands — and a comparator is far easier
 * to read and to tie-break than four ORDER BY branches. The amount sorts fall
 * back to age, so two invoices for the same figure keep a stable, meaningful
 * order rather than whatever SQLite happens to return.
 */
export function outstandingInvoices(
  now = new Date(),
  sort: OutstandingSort = 'oldest',
): OutstandingInvoice[] {
  const rows = db
    .select({
      id: invoice.id,
      jobId: invoice.jobId,
      number: invoice.number,
      issuedAt: invoice.issuedAt,
      totalMinor: invoice.totalMinor,
      customerName: customer.name,
      make: vehicle.make,
      model: vehicle.model,
      plate: vehicle.plate,
    })
    .from(invoice)
    .leftJoin(job, eq(job.id, invoice.jobId))
    .leftJoin(customer, eq(customer.id, job.customerId))
    .leftJoin(vehicle, eq(vehicle.id, job.vehicleId))
    .where(and(isNull(invoice.deletedAt), isNull(invoice.paidAt)))
    .orderBy(asc(invoice.issuedAt))
    .all()

  return rows
    .map(({ make, model, plate, ...row }) => ({
      ...row,
      vehicleLabel: vehicleLabel({ make, model, plate }),
      daysOutstanding: daysBetween(new Date(row.issuedAt), now),
    }))
    .sort(SORTS[sort])
}

// ------------------------------------------------------------------ ledger

/**
 * Every invoice in a window, newest first — the list you hand an accountant.
 *
 * `to` is exclusive so a caller can pass the first moment of the next period
 * without double-counting an invoice issued exactly on the boundary.
 */
export function ledger(from: Date, to: Date): LedgerEntry[] {
  return db
    .select({
      id: invoice.id,
      jobId: invoice.jobId,
      number: invoice.number,
      issuedAt: invoice.issuedAt,
      totalMinor: invoice.totalMinor,
      paidAt: invoice.paidAt,
      customerName: customer.name,
      make: vehicle.make,
      model: vehicle.model,
      plate: vehicle.plate,
    })
    .from(invoice)
    .leftJoin(job, eq(job.id, invoice.jobId))
    .leftJoin(customer, eq(customer.id, job.customerId))
    .leftJoin(vehicle, eq(vehicle.id, job.vehicleId))
    .where(
      and(
        isNull(invoice.deletedAt),
        gte(invoice.issuedAt, from.toISOString()),
        lt(invoice.issuedAt, to.toISOString()),
      ),
    )
    .orderBy(desc(invoice.issuedAt))
    .all()
    .map(({ paidAt, make, model, plate, ...rest }) => ({
      ...rest,
      vehicleLabel: vehicleLabel({ make, model, plate }),
      paid: paidAt !== null,
    }))
}

// ------------------------------------------------------------------ totals

/**
 * Headline figures for a window.
 *
 * The currency comes from the invoices themselves rather than the business row,
 * because an invoice freezes its currency at finalise and the business setting
 * can change afterwards. When a window somehow spans two currencies this
 * returns null, and the screen shows counts without a misleading total.
 */
export function totalsBetween(from: Date, to: Date): EarningsTotals {
  const rows = db
    .select({
      totalMinor: invoice.totalMinor,
      paidAt: invoice.paidAt,
      currencyCode: invoice.currencyCode,
    })
    .from(invoice)
    .where(
      and(
        isNull(invoice.deletedAt),
        gte(invoice.issuedAt, from.toISOString()),
        lt(invoice.issuedAt, to.toISOString()),
      ),
    )
    .all()

  const currencies = new Set(rows.map((row) => row.currencyCode))

  return rows.reduce<EarningsTotals>(
    (totals, row) => ({
      invoicedMinor: totals.invoicedMinor + row.totalMinor,
      paidMinor: totals.paidMinor + (row.paidAt !== null ? row.totalMinor : 0),
      outstandingMinor: totals.outstandingMinor + (row.paidAt === null ? row.totalMinor : 0),
      invoiceCount: totals.invoiceCount + 1,
      currencyCode: totals.currencyCode,
    }),
    {
      invoicedMinor: 0,
      paidMinor: 0,
      outstandingMinor: 0,
      invoiceCount: 0,
      currencyCode: currencies.size === 1 ? [...currencies][0] : null,
    },
  )
}
