import { checkEntitlement, withinRateLimit } from './entitlement'
import { callerIp, sharedSecretOk } from './gate'
import { extractJob, type ExtractRequest } from './extract'
import { providerFor, ProviderError, type ProviderEnv } from './providers'

/**
 * The only server this app has.
 *
 * It exists for one reason: an LLM API key cannot ship inside a mobile app.
 * There is no database, no user table, no session state and no sync protocol —
 * everything except voice extraction works with the network switched off
 * (docs/ARCHITECTURE.md §2).
 */

export type Env = ProviderEnv & {
  REVENUECAT_SECRET_KEY?: string
  /** Shared secret the app must present. Unset means open — dev only. */
  VOICE_SHARED_SECRET?: string
  VOICE_RATE_LIMIT?: KVNamespace
  DAILY_LIMIT?: string
  IP_DAILY_LIMIT?: string
}

const DEFAULT_DAILY_LIMIT = 200
/**
 * Higher than the per-device cap because a household, a depot or a café can
 * legitimately share one address, but far below what an abuser would want.
 */
const DEFAULT_IP_DAILY_LIMIT = 500
const MAX_TRANSCRIPT_CHARS = 4000
const MAX_HINTS = 100

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') return cors(new Response(null, { status: 204 }))
    if (new URL(request.url).pathname !== '/voice/extract') {
      return cors(json({ error: 'not_found' }, 404))
    }
    if (request.method !== 'POST') {
      return cors(json({ error: 'method_not_allowed' }, 405))
    }

    // Checked before the body is even read: a request that cannot be from the
    // app should cost as little as possible, and should not reveal whether its
    // payload was well-formed. 404 rather than 401 so a scanner learns nothing
    // about what lives here.
    if (!sharedSecretOk(request, env.VOICE_SHARED_SECRET)) {
      return cors(json({ error: 'not_found' }, 404))
    }

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return cors(json({ error: 'invalid_json' }, 400))
    }

    const parsed = parseBody(body)
    if ('error' in parsed) return cors(json({ error: parsed.error }, 400))

    const entitlement = await checkEntitlement(parsed.deviceId, env.REVENUECAT_SECRET_KEY)
    if (!entitlement.allowed) {
      // 402 for "you need to subscribe", 503 for "we could not check".
      // The app degrades to manual entry either way.
      return cors(
        entitlement.reason === 'not_entitled'
          ? json({ error: 'not_entitled' }, 402)
          : json({ error: 'entitlement_unavailable' }, 503),
      )
    }

    const withinLimits = await withinRateLimit(
      env.VOICE_RATE_LIMIT,
      { deviceId: parsed.deviceId, ip: callerIp(request) },
      Number(env.DAILY_LIMIT ?? DEFAULT_DAILY_LIMIT),
      Number(env.IP_DAILY_LIMIT ?? DEFAULT_IP_DAILY_LIMIT),
    )
    if (!withinLimits) return cors(json({ error: 'rate_limited' }, 429))

    let provider
    try {
      provider = providerFor(env)
    } catch (error) {
      // A misconfigured Worker is an operator error, not a user error. It is
      // called out separately so it does not hide inside "extraction failed"
      // and get mistaken for a flaky model.
      console.error('provider_misconfigured', errorLabel(error))
      return cors(json({ error: 'provider_not_configured' }, 500))
    }

    try {
      const result = await extractJob(provider, parsed.request)
      return cors(json(result, 200))
    } catch (error) {
      // Never log the transcript or the extracted fields — they contain
      // customer names, phone numbers and registration plates (docs/PRD.md §11).
      console.error('extract_failed', errorLabel(error))
      return cors(json({ error: 'extraction_failed' }, 502))
    }
  },
}

type ParsedBody = { deviceId: string; request: ExtractRequest } | { error: string }

function parseBody(body: unknown): ParsedBody {
  if (typeof body !== 'object' || body === null) return { error: 'invalid_body' }
  const input = body as Record<string, unknown>

  const deviceId = typeof input.deviceId === 'string' ? input.deviceId.trim() : ''
  if (deviceId === '') return { error: 'missing_device_id' }

  const transcript = typeof input.transcript === 'string' ? input.transcript.trim() : ''
  if (transcript === '') return { error: 'missing_transcript' }
  if (transcript.length > MAX_TRANSCRIPT_CHARS) return { error: 'transcript_too_long' }

  const regionCode =
    typeof input.regionCode === 'string' && /^[A-Za-z]{2}$/.test(input.regionCode)
      ? input.regionCode.toUpperCase()
      : 'GB'

  return {
    deviceId,
    request: {
      transcript,
      regionCode,
      knownCustomers: stringList(input.knownCustomers),
      knownVehicles: stringList(input.knownVehicles),
    },
  }
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '')
    .slice(0, MAX_HINTS)
}

/** Error type only — never the message, which can echo request content. */
function errorLabel(error: unknown): string {
  if (error instanceof ProviderError) return error.label
  if (error instanceof Error) return error.name
  return 'unknown'
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function cors(response: Response): Response {
  response.headers.set('access-control-allow-origin', '*')
  response.headers.set('access-control-allow-headers', 'content-type')
  response.headers.set('access-control-allow-methods', 'POST, OPTIONS')
  return response
}
