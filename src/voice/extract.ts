import { parseLocally } from './parseLocal'
import { extractRemotely, VoiceError } from './client'
import { sanitise, type ExtractResult } from './sanitise'

/**
 * The single seam between "we have a transcript" and "we have fields".
 *
 * Two implementations sit behind it and both satisfy the same contract, so
 * switching is a configuration change, not a code change:
 *
 *   local   deterministic parsing on the device — free, instant, offline
 *   remote  the Cloudflare Worker calling Claude — better on messy speech
 *
 * Which one runs is decided by `EXPO_PUBLIC_VOICE_API_URL` alone. Set it and
 * the app uses the Worker, falling back to local parsing if the call fails so
 * a dead signal never leaves the user with nothing. Leave it unset and the app
 * is entirely local, with no server and no cost.
 *
 * See docs/ARCHITECTURE.md §7 for the switch procedure.
 */

export type VoiceExtraction = ExtractResult

export type VoiceInput = {
  transcript: string
  deviceId: string
  regionCode: string
  knownCustomers: string[]
  knownVehicles: string[]
}

export type VoiceSource = 'local' | 'remote'

export type VoiceOutcome = {
  result: VoiceExtraction
  source: VoiceSource
  /** Set when the remote path was configured but could not be used. */
  degradedFrom?: VoiceError
}

export function isRemoteConfigured(): boolean {
  return Boolean(process.env.EXPO_PUBLIC_VOICE_API_URL)
}

/**
 * Always async, even on the local path.
 *
 * Local parsing is synchronous, but the caller must already handle a pending
 * state so that turning the remote path on later is a configuration change
 * rather than a component rewrite.
 */
export async function extract(input: VoiceInput): Promise<VoiceOutcome> {
  if (isRemoteConfigured()) {
    try {
      const result = await extractRemotely(input)
      // The same validation guards both paths — a remote result is not trusted
      // any more than a local one.
      return { result: sanitise(result), source: 'remote' }
    } catch (error) {
      const failure = error instanceof VoiceError ? error : new VoiceError('failed')
      // Entitlement is the one failure worth surfacing rather than silently
      // covering, because the user can act on it. Everything else degrades.
      if (failure.failure === 'not_entitled') throw failure
      return {
        result: sanitise(parseLocally(input)),
        source: 'local',
        degradedFrom: failure,
      }
    }
  }

  return { result: sanitise(parseLocally(input)), source: 'local' }
}
