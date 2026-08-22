import { eq } from 'drizzle-orm'
import { db } from '../client'
import { newId, nowIso } from '../ids'
import { setting } from '../schema'

const DEVICE_ID_KEY = 'device_id'

export function getSetting(key: string): string | null {
  return db.select().from(setting).where(eq(setting.key, key)).limit(1).all()[0]?.value ?? null
}

export function setSetting(key: string, value: string): void {
  db.insert(setting)
    .values({ key, value, updatedAt: nowIso() })
    .onConflictDoUpdate({ target: setting.key, set: { value, updatedAt: nowIso() } })
    .run()
}

/**
 * Anonymous per-install identifier, generated on first use.
 *
 * Used as the RevenueCat `app_user_id` and the analytics distinct id, which is
 * what lets a subscription restore and voice entitlement work without the user
 * ever creating an account (docs/ARCHITECTURE.md §4). Contains no personal
 * information and is never derived from device hardware identifiers.
 */
export function getDeviceId(): string {
  const existing = getSetting(DEVICE_ID_KEY)
  if (existing) return existing

  const created = newId()
  setSetting(DEVICE_ID_KEY, created)
  return created
}
