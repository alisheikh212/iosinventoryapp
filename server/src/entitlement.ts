/**
 * Server-side entitlement check for the voice endpoint.
 *
 * Note the deliberate asymmetry with the app. In the app, entitlement checks
 * **fail open** — a user must never be blocked from billing for work they have
 * done (docs/PRD.md §10). Here the check **fails closed**, because this
 * endpoint holds an API key that costs real money and an open proxy would be
 * abused.
 *
 * Those two rules do not conflict: voice is an accelerator, not the billing
 * path. A user who is refused here falls back to typing, and can still finish
 * and send the invoice.
 */

export type EntitlementResult =
  | { allowed: true }
  | { allowed: false; reason: 'not_entitled' | 'unavailable' }

const ENTITLEMENT_ID = 'pro'

export async function checkEntitlement(
  deviceId: string,
  secretKey: string | undefined,
): Promise<EntitlementResult> {
  // Local development without a RevenueCat key: allow, so the flow can be
  // exercised end to end. Never reachable in production, where the key is set.
  if (!secretKey) return { allowed: true }

  let response: Response
  try {
    response = await fetch(
      `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(deviceId)}`,
      {
        headers: {
          Authorization: `Bearer ${secretKey}`,
          Accept: 'application/json',
        },
      },
    )
  } catch {
    return { allowed: false, reason: 'unavailable' }
  }

  if (!response.ok) return { allowed: false, reason: 'unavailable' }

  const body = (await response.json()) as {
    subscriber?: { entitlements?: Record<string, { expires_date: string | null }> }
  }

  const entitlement = body.subscriber?.entitlements?.[ENTITLEMENT_ID]
  if (!entitlement) return { allowed: false, reason: 'not_entitled' }

  // A null expiry means a lifetime entitlement; otherwise it must be in the future.
  if (entitlement.expires_date === null) return { allowed: true }
  return Date.parse(entitlement.expires_date) > Date.now()
    ? { allowed: true }
    : { allowed: false, reason: 'not_entitled' }
}

/**
 * Per-device daily cap. Backed by KV so it survives across Worker isolates.
 * A generous ceiling — it exists to bound abuse and runaway cost, not to
 * ration normal use.
 */
export async function withinRateLimit(
  kv: KVNamespace | undefined,
  deviceId: string,
  limitPerDay: number,
): Promise<boolean> {
  if (!kv) return true

  const key = `voice:${deviceId}:${new Date().toISOString().slice(0, 10)}`
  const current = Number((await kv.get(key)) ?? '0')
  if (current >= limitPerDay) return false

  // Two days of TTL so a device crossing midnight in any timezone keeps a
  // coherent count.
  await kv.put(key, String(current + 1), { expirationTtl: 60 * 60 * 48 })
  return true
}
