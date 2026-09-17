import { ProviderError, type CompletionRequest, type Provider } from './types'

/**
 * OpenRouter — one key, many models.
 *
 * Chosen so the model is a configuration value rather than a commitment: a
 * Gemini Flash or a small open model costs a fraction of a frontier model, and
 * this task is bounded enough that the cheap ones do it well. Swapping model is
 * `wrangler secret put VOICE_MODEL`.
 *
 * Plain `fetch` rather than an SDK. The API is OpenAI-shaped and the Workers
 * runtime has fetch natively, so a dependency would buy nothing and cost cold
 * start time.
 *
 * **Structured output is requested but never trusted.** Support for
 * `response_format: json_schema` varies by model on OpenRouter, and a model
 * that ignores it happily returns JSON wrapped in a markdown fence. The
 * response is therefore unwrapped defensively here and validated against the
 * schema in extract.ts — a provider that returns something unexpected must fail
 * loudly into manual entry rather than half-fill a form.
 */

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions'

/** Cheap, fast, and comfortably good enough for bounded extraction. */
export const DEFAULT_MODEL = 'google/gemini-2.5-flash'

export function openRouterProvider(apiKey: string, model = DEFAULT_MODEL): Provider {
  return {
    name: 'openrouter',

    async complete({ system, user, schema, schemaName }: CompletionRequest): Promise<string> {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          // OpenRouter attributes traffic with these. Neither is a secret and
          // neither carries customer data.
          'HTTP-Referer': 'https://getbill.app',
          'X-Title': 'GetBill',
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
          response_format: {
            type: 'json_schema',
            json_schema: { name: schemaName, strict: true, schema },
          },
        }),
      })

      if (!response.ok) {
        // The body can echo the request, which contains a customer's name and
        // registration plate, so it is never read into the error.
        throw new ProviderError('openrouter', response.status, 'request failed')
      }

      const body = (await response.json()) as {
        choices?: { message?: { content?: string | null } }[]
        error?: { message?: string }
      }

      if (body.error) throw new ProviderError('openrouter', null, 'provider error')

      const content = body.choices?.[0]?.message?.content
      if (typeof content !== 'string' || content.trim() === '') {
        throw new ProviderError('openrouter', null, 'empty completion')
      }

      return unwrapJson(content)
    },
  }
}

/**
 * Strips a markdown fence if the model added one.
 *
 * Models that do not honour `json_schema` still return valid JSON — just
 * wrapped in ```json. Tolerating that is the difference between a cheap model
 * working and a cheap model looking broken.
 */
export function unwrapJson(text: string): string {
  const trimmed = text.trim()
  const fenced = trimmed.match(/^```(?:json)?\s*\n([\s\S]*?)\n?```$/)
  return fenced ? fenced[1].trim() : trimmed
}
