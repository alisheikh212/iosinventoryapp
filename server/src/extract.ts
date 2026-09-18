import { ProviderError, type Provider } from './providers/types'
import { sanitise, type ExtractResult } from '../../src/voice/sanitise'

/**
 * Turns a spoken job description into structured fields.
 *
 * The single hard rule: **no monetary value and no hour count is ever
 * extracted.** "Two and a half hours at seventy-five" misheard as "seventy"
 * sends a wrong bill to a real customer. Descriptions being slightly off is a
 * typo; a number being off is a dispute (docs/PRD.md §6).
 */

export type { ExtractResult }

export type ExtractRequest = {
  transcript: string
  /** ISO country code — drives spelling and terminology. */
  regionCode: string
  /** The user's saved customer names, used as vocabulary hints. */
  knownCustomers: string[]
  /** The user's saved vehicles ("2018 Ford F-150"), used as vocabulary hints. */
  knownVehicles: string[]
}

const nullableString = { anyOf: [{ type: 'string' }, { type: 'null' }] } as const
const nullableInteger = { anyOf: [{ type: 'integer' }, { type: 'null' }] } as const

const RESULT_SCHEMA = {
  type: 'object',
  properties: {
    customerName: nullableString,
    vehicle: {
      type: 'object',
      properties: {
        year: nullableInteger,
        make: nullableString,
        model: nullableString,
        plate: nullableString,
      },
      required: ['year', 'make', 'model', 'plate'],
      additionalProperties: false,
    },
    mileage: nullableInteger,
    workItems: { type: 'array', items: { type: 'string' } },
  },
  required: ['customerName', 'vehicle', 'mileage', 'workItems'],
  additionalProperties: false,
} as const

/** Region-specific spelling and terminology the output should use. */
const REGION_STYLE: Record<string, string> = {
  GB: 'British English. Use tyre, bonnet, boot, windscreen, petrol, spanner, offside/nearside. Mileage in miles.',
  IE: 'British English. Use tyre, bonnet, boot, windscreen, petrol, offside/nearside. Mileage in kilometres.',
  AU: 'Australian English. Use tyre, bonnet, boot, windscreen, petrol, rego for registration. Mileage in kilometres.',
  NZ: 'New Zealand English. Use tyre, bonnet, boot, windscreen, petrol, rego for registration. Mileage in kilometres.',
  ZA: 'South African English. Use tyre, bonnet, boot, windscreen, petrol. Mileage in kilometres.',
  US: 'American English. Use tire, hood, trunk, windshield, gas, driver side/passenger side. Mileage in miles.',
  CA: 'Canadian English. Use tire, hood, trunk, windshield, gas. Mileage in kilometres.',
}

const SYSTEM_PROMPT = `You convert a vehicle tradesperson's spoken job note into structured fields for an invoicing app. The speaker is a mobile mechanic, detailer, dent repair or tyre technician describing a job they have just finished.

Extract only what was actually said. Leave a field null rather than guessing.

Never extract money or time. Prices, hourly rates, labour hours, quantities and totals are entered by hand in the app, because a misheard number becomes a wrong bill. If the speaker mentions a price or a duration, ignore it — do not fold it into a work item description either.

Work items are the jobs performed, one per item, written as a customer would want to read them on an invoice: sentence case, no leading bullet, no trailing full stop. Tidy filler and false starts, but never invent work that was not described.

Match names and vehicles against the supplied lists when the transcript plausibly refers to one of them — speech recognition mangles proper nouns, so prefer a known customer or vehicle over a literal transcription. If nothing matches, use what was said.

A registration plate should be uppercase with the speaker's spacing preserved.

Mileage is the one number you do extract, so read it the way a driver says it. "A hundred and eighty k", "180k" and "a hundred and eighty thousand" all mean 180000 — k means thousand on an odometer, never a literal 180. "Eighty four three" after a thousands figure means 84300. An odometer reading below 1000 is possible but rare, so prefer the thousands reading unless the speaker clearly means a nearly new vehicle. If you cannot tell, return null rather than a figure that is out by a thousand.`

export function buildUserMessage(request: ExtractRequest): string {
  const style = REGION_STYLE[request.regionCode] ?? REGION_STYLE.GB

  return [
    `Write the output in ${style}`,
    '',
    `Saved customers: ${formatHints(request.knownCustomers)}`,
    `Saved vehicles: ${formatHints(request.knownVehicles)}`,
    '',
    'Transcript:',
    request.transcript,
  ].join('\n')
}

export async function extractJob(
  provider: Provider,
  request: ExtractRequest,
): Promise<ExtractResult> {
  const json = await provider.complete({
    system: SYSTEM_PROMPT,
    user: buildUserMessage(request),
    schema: RESULT_SCHEMA as unknown as Record<string, unknown>,
    schemaName: 'job_extraction',
  })

  return parseResult(provider.name, json)
}

function formatHints(values: string[]): string {
  const trimmed = values.map((value) => value.trim()).filter((value) => value !== '')
  return trimmed.length === 0 ? '(none saved yet)' : trimmed.join(', ')
}

/**
 * Validates and sanitises whatever the provider returned.
 *
 * This runs for every provider, which is the point of the seam: a cheap model
 * that returns a plausible-looking object with a `labourHours` field bolted on
 * is stripped here by the same `sanitise` the local parser goes through. A
 * provider can be swapped for a cheaper one without re-auditing the rule that
 * voice never fills in money or hours.
 *
 * Throws rather than returning a partial result — the caller degrades to manual
 * entry, which always works.
 */
export function parseResult(providerName: string, json: string): ExtractResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new ProviderError(providerName, null, 'response was not JSON')
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new ProviderError(providerName, null, 'response was not an object')
  }

  const result = parsed as Partial<ExtractResult>
  if (!Array.isArray(result.workItems)) {
    // The one field the app genuinely needs. A model that omits it has not
    // understood the task, and a form filled from it would look broken.
    throw new ProviderError(providerName, null, 'response had no workItems')
  }

  return sanitise(parsed as ExtractResult)
}
