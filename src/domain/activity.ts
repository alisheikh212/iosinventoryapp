import { startOfDay } from './earnings'

/**
 * Grouping for the notifications feed.
 *
 * These are **derived events, not push notifications.** Nothing is delivered
 * to the phone and nothing is stored: the feed is read out of invoices and
 * customers by their timestamps. That matters for expectations — the app
 * cannot tell a user something happened while it was closed, it can only show
 * them what is true when they look.
 *
 * Pure, because bucketing by day is date arithmetic and date arithmetic is
 * where this kind of screen goes wrong.
 */

export type ActivityKind = 'paid' | 'overdue' | 'issued' | 'customer'

export type ActivityEvent = {
  id: string
  kind: ActivityKind
  /** When it happened, ISO. */
  at: string
  title: string
  subtitle: string | null
  amountMinor: number | null
  /** Where tapping it should go, when there is somewhere. */
  jobId: string | null
}

export type ActivityGroup = { title: string; events: ActivityEvent[] }

/**
 * Newest first, bucketed into Today, Yesterday and then by month.
 *
 * Months rather than an undifferentiated "Earlier": a feed that ends in one
 * long unlabelled run gives no sense of how far back you have scrolled, and
 * the whole point of looking is to place something in time.
 */
export function groupActivity(events: ActivityEvent[], now = new Date()): ActivityGroup[] {
  const today = startOfDay(now).getTime()
  const yesterday = today - 24 * 60 * 60 * 1000

  const sorted = [...events].sort((a, b) => b.at.localeCompare(a.at))
  const groups: ActivityGroup[] = []

  for (const event of sorted) {
    const at = new Date(event.at)
    const day = startOfDay(at).getTime()

    const title =
      day >= today
        ? 'Today'
        : day >= yesterday
          ? 'Yesterday'
          : new Intl.DateTimeFormat(undefined, {
              month: 'long',
              ...(at.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
            }).format(at)

    const last = groups[groups.length - 1]
    if (last && last.title === title) last.events.push(event)
    else groups.push({ title, events: [event] })
  }

  return groups
}

/** "2m ago", "3h ago", "2d ago" — the relative stamp on each row. */
export function timeAgo(at: string, now = new Date()): string {
  const minutes = Math.floor((now.getTime() - Date.parse(at)) / 60_000)

  // A future timestamp is possible: an invoice can be dated ahead. Saying
  // "-3h ago" would be nonsense, so it reads as just landed.
  if (!Number.isFinite(minutes) || minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`

  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`

  const weeks = Math.floor(days / 7)
  return weeks < 5 ? `${weeks}w ago` : `${Math.floor(days / 30)}mo ago`
}
