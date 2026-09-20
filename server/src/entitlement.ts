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
 * Daily caps, counted per day in KV so they survive across Worker isolates.
 *
 * Two counters on purpose, because they defend against different things:
 *
 *   - **By device** is honest bookkeeping for an honest app. `deviceId` is
 *     generated on the phone and sent in the request body, so anyone willing
 *     to send a fresh one each time resets their own counter. On its own this
 *     bounds nothing.
 *   - **By IP** is the one an attacker has to work at. Cloudflare supplies it
 *     and the client cannot choose it. Not perfect either — a café shares one
 *     and a proxy pool defeats it — but it is a *different* axis, so both have
 *     to be beaten at once.
 *
 * Generous ceilings. These exist to bound runaway cost, not to ration use.
 */
export async function withinRateLimit(
  kv: KVNamespace | undefined,
  identity: { deviceId: string; ip: string | null },
  limitPerDay: number,
  ipLimitPerDay: number,
): Promise<boolean> {
  if (!kv) return true

  const day = new Date().toISOString().slice(0, 10)
  if (!(await bump(kv, `voice:${identity.deviceId}:${day}`, limitPerDay))) return false
  if (identity.ip && !(await bump(kv, `voice:ip:${identity.ip}:${day}`, ipLimitPerDay))) {
    return false
  }
  return true
}

async function bump(kv: KVNamespace, key: string, limit: number): Promise<boolean> {
  const current = Number((await kv.get(key)) ?? '0')
  if (current >= limit) return false

  // Two days of TTL so a counter crossing midnight in any timezone stays
  // coherent.
  await kv.put(key, String(current + 1), { expirationTtl: 60 * 60 * 48 })
  return true
}
