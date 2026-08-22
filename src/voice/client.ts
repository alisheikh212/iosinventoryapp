import type { ExtractResult } from './sanitise'

/**
 * The remote extraction path — the Cloudflare Worker calling Claude.
 *
 * Off by default. It runs only when `EXPO_PUBLIC_VOICE_API_URL` is set; see
 * `extract.ts` for the switch. Only the transcript leaves the device —
 * recognition happens on the phone, so the customer's voice is never uploaded
 * (docs/PRD.md §6). Saved customer and vehicle names travel with it as
 * vocabulary hints.
 */

export type VoiceFailure =
  | 'offline'
  | 'not_configured'
  | 'not_entitled'
  | 'rate_limited'
  | 'failed'

export class VoiceError extends Error {
  constructor(readonly failure: VoiceFailure) {
    super(failure)
    this.name = 'VoiceError'
  }
}

const TIMEOUT_MS = 20_000

export async function extractRemotely(input: {
  transcript: string
  deviceId: string
  regionCode: string
  knownCustomers: string[]
  knownVehicles: string[]
}): Promise<ExtractResult> {
  const endpoint = process.env.EXPO_PUBLIC_VOICE_API_URL
  if (!endpoint) throw new VoiceError('not_configured')

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS)

  let response: Response
  try {
    response = await fetch(`${endpoint.replace(/\/$/, '')}/voice/extract`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
      signal: controller.signal,
    })
  } catch {
    // No connectivity, DNS failure, or timeout. The caller falls back to local
    // parsing rather than leaving the user with nothing.
    throw new VoiceError('offline')
  } finally {
    clearTimeout(timeout)
  }

  if (response.status === 402) throw new VoiceError('not_entitled')
  if (response.status === 429) throw new VoiceError('rate_limited')
  if (response.status === 503) throw new VoiceError('offline')
  if (!response.ok) throw new VoiceError('failed')

  return (await response.json()) as ExtractResult
}

/**
 * Copy for the cases the user can act on. Everything else degrades silently to
 * local parsing, because a banner about a server the user did not know existed
 * is noise, not information.
 */
export function messageForFailure(failure: VoiceFailure): string | null {
  switch (failure) {
    case 'not_entitled':
      return 'Voice is part of the paid plan. You can still type the job in as usual.'
    case 'rate_limited':
    case 'offline':
    case 'not_configured':
    case 'failed':
      return null
  }
}
