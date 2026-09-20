import { and, desc, eq, isNull } from 'drizzle-orm'
import { db } from '../client'
import { customer, invoice, job } from '../schema'
import { isOverdue } from '@/domain/due'
import { formatMoney } from '@/domain/money'
import type { ActivityEvent } from '@/domain/activity'

/**
 * The notifications feed, derived rather than stored.
 *
 * Nothing here is a push notification and nothing is persisted: every entry
 * is read out of invoices and customers by their own timestamps. That is a
 * real constraint worth stating — the app cannot tell anyone something
 * happened while it was closed, only show what is true when they look.
 *
 * It is also why there is no unread state. Marking things read would need a
 * store, and a badge that lies about what you have seen is worse than no
 * badge. The overdue count on the dashboard already carries the urgency.
 */

const RECENT_LIMIT = 60

export function recentActivity(now = new Date(), currencyCode = 'GBP'): ActivityEvent[] {
  const money = (minor: number) => formatMoney(minor, currencyCode)

  const invoices = db
    .select({
      id: invoice.id,
      jobId: invoice.jobId,
      number: invoice.number,
      issuedAt: invoice.issuedAt,
      paidAt: invoice.paidAt,
      dueAt: invoice.dueAt,
      totalMinor: invoice.totalMinor,
      customerName: customer.name,
    })
    .from(invoice)
    .leftJoin(job, eq(job.id, invoice.jobId))
    .leftJoin(customer, eq(customer.id, job.customerId))
    .where(isNull(invoice.deletedAt))
    .orderBy(desc(invoice.issuedAt))
    .limit(RECENT_LIMIT)
    .all()

  const events: ActivityEvent[] = []

  for (const row of invoices) {
    const who = row.customerName ?? 'No customer'

    if (row.paidAt) {
      events.push({
        id: `paid:${row.id}`,
        kind: 'paid',
        at: row.paidAt,
        title: 'Payment received',
        subtitle: `${money(row.totalMinor)} from ${who}`,
        amountMinor: row.totalMinor,
        jobId: row.jobId,
      })
    } else if (isOverdue(row.dueAt, row.paidAt, now)) {
      // Dated at the deadline, not at now, so it sits in the feed where it
      // actually happened rather than jumping to the top every time the
      // screen is opened.
      events.push({
        id: `overdue:${row.id}`,
        kind: 'overdue',
        at: row.dueAt as string,
        title: 'Job overdue',
        subtitle: `${who} · ${row.number}`,
        amountMinor: row.totalMinor,
        jobId: row.jobId,
      })
    }

    events.push({
      id: `issued:${row.id}`,
      kind: 'issued',
      at: row.issuedAt,
      title: 'Invoice sent',
      subtitle: `${row.number} · ${who}`,
      amountMinor: row.totalMinor,
      jobId: row.jobId,
    })
  }

  const customers = db
    .select({ id: customer.id, name: customer.name, createdAt: customer.createdAt })
    .from(customer)
    .where(isNull(customer.deletedAt))
    .orderBy(desc(customer.createdAt))
    .limit(20)
    .all()

  for (const row of customers) {
    events.push({
      id: `customer:${row.id}`,
      kind: 'customer',
      at: row.createdAt,
      title: 'New customer',
      subtitle: `${row.name} added`,
      amountMinor: null,
      jobId: null,
    })
  }

  return events
}

/** Whether anything needs attention, for the bell's dot. */
export function hasUnsettledWork(now = new Date()): boolean {
  const overdue = db
    .select({ dueAt: invoice.dueAt, paidAt: invoice.paidAt })
    .from(invoice)
    .where(and(isNull(invoice.deletedAt), isNull(invoice.paidAt)))
    .all()

  return overdue.some((row) => isOverdue(row.dueAt, row.paidAt, now))
}
