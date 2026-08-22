import { getDeviceId } from '@/db/repositories/settingRepo'
import { emit, toRecord, type AnalyticsEvent } from './events'

export * from './events'

/**
 * Records an event against the anonymous per-install id.
 *
 * The taxonomy lives in `events.ts` with no platform imports, so the "no PII,
 * no amounts" guarantee is testable without a simulator. This file is only the
 * edge that knows about the database.
 */
export function track(event: AnalyticsEvent): void {
  try {
    emit(toRecord(event, getDeviceId()))
  } catch {
    // Analytics must never be able to interrupt a user billing for their work.
  }
}
