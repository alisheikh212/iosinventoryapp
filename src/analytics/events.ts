/**
 * Product analytics — the taxonomy from docs/PRD.md §12, and nothing else.
 *
 * The whole module is one closed union. There is no `track(name, props)` escape
 * hatch, because that is how PII gets into an analytics pipeline: not by
 * decision, but by someone in a hurry adding `{ customer: name }` to an
 * existing call. Here the event names are fixed, every property is a number, a
 * boolean or a value from a small set, and adding an event means editing this
 * file — which is exactly the moment to ask whether it should exist.
 *
 * No amounts. A job total is commercially sensitive and answers no question we
 * are asking (docs/PRD.md §11).
 *
 * PostHog is not wired up yet: it needs a project key, and the questions this
 * answers only matter once there are users. `sink` is the single place that
 * changes. The identity attached is the anonymous per-install id, never an
 * email or a device identifier.
 */

export type AnalyticsEvent =
  | { name: 'app_opened'; firstOpen: boolean }
  | { name: 'job_started'; entry: 'manual' | 'voice' }
  | { name: 'voice_recording_started' }
  | { name: 'voice_extraction_succeeded'; durationMs: number; fieldsFilled: number }
  | { name: 'voice_extraction_failed'; reason: string }
  | {
      name: 'job_saved'
      hasPhotos: boolean
      hasSignature: boolean
      lineItemCount: number
    }
  | { name: 'invoice_generated'; templateId: string; offline: boolean }
  | { name: 'invoice_shared'; channelAvailable: boolean }
  | { name: 'invoice_marked_paid' }
  | { name: 'free_limit_reached' }
  | { name: 'paywall_viewed'; trigger: 'limit' | 'voice' | 'settings' }
  | { name: 'subscription_started'; plan: 'weekly' | 'annual' }
  | { name: 'subscription_cancelled' }
  | { name: 'trial_started' }
  | { name: 'trial_expired' }

export type AnalyticsRecord = {
  event: string
  properties: Record<string, string | number | boolean>
  /** Anonymous per-install id. Contains nothing derived from the person. */
  distinctId: string
}

type Sink = (record: AnalyticsRecord) => void

let sink: Sink = () => {
  // Dropped on the floor until a provider is configured. Deliberately silent:
  // an analytics event is never important enough to log noise in its place.
}

export function setAnalyticsSink(next: Sink): void {
  sink = next
}

/** Hands a finished record to whatever sink is configured. */
export function emit(record: AnalyticsRecord): void {
  sink(record)
}

/**
 * Splits an event into a name and its properties.
 *
 * Exported so the taxonomy can be tested without a provider — and so the
 * "no PII, no amounts" guarantee is checked rather than asserted in a comment.
 */
export function toRecord(event: AnalyticsEvent, distinctId: string): AnalyticsRecord {
  const { name, ...properties } = event
  return { event: name, properties, distinctId }
}
