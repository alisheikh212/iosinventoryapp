import Anthropic from '@anthropic-ai/sdk'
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

A registration plate should be uppercase with the speaker's spacing preserved.`

export async function extractJob(
  client: Anthropic,
  request: ExtractRequest,
): Promise<ExtractResult> {
  const style = REGION_STYLE[request.regionCode] ?? REGION_STYLE.GB

  const response = await client.messages.create({
    model: 'claude-opus-5',
    max_tokens: 2048,
    system: SYSTEM_PROMPT,
    output_config: {
      // Short, scoped extraction — low effort keeps latency and cost down
      // without hurting quality on a task this bounded.
      effort: 'low',
      format: { type: 'json_schema', schema: RESULT_SCHEMA },
    },
    messages: [
      {
        role: 'user',
        content: [
          `Write the output in ${style}`,
          '',
          `Saved customers: ${formatHints(request.knownCustomers)}`,
          `Saved vehicles: ${formatHints(request.knownVehicles)}`,
          '',
          'Transcript:',
          request.transcript,
        ].join('\n'),
      },
    ],
  })

  return parseResult(response)
}

function formatHints(values: string[]): string {
  const trimmed = values.map((value) => value.trim()).filter((value) => value !== '')
  return trimmed.length === 0 ? '(none saved yet)' : trimmed.join(', ')
}

/**
 * Reads the structured output. Throws rather than returning a partial result —
 * the caller degrades to manual entry, which always works.
 */
export function parseResult(response: Anthropic.Message): ExtractResult {
  if (response.stop_reason === 'refusal') {
    throw new Error('refusal')
  }

  const textBlock = response.content.find(
    (block): block is Anthropic.TextBlock => block.type === 'text',
  )
  if (!textBlock) throw new Error('no text block in response')

  const parsed = JSON.parse(textBlock.text) as ExtractResult
  return sanitise(parsed)
}
