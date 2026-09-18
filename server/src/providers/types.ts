/**
 * The seam between "we have a prompt" and "we have JSON".
 *
 * Extraction is a small, bounded task: one system prompt, one user message, one
 * JSON object back that matches a fixed schema. Nothing about it is specific to
 * a vendor, so the vendor sits behind this interface and is chosen by
 * configuration. Changing provider is a `wrangler secret put` and a redeploy —
 * no code change, exactly like the local/remote switch on the app side.
 *
 * `complete` returns the raw JSON **text**. Parsing, schema validation and
 * sanitising happen once, in extract.ts, so every provider is held to the same
 * standard and none of them can bypass the rule that voice never fills in a
 * price or an hour count.
 */

export type CompletionRequest = {
  system: string
  user: string
  /** JSON Schema the response must conform to. */
  schema: Record<string, unknown>
  schemaName: string
}

export type Provider = {
  /** Used only in error labels, so it must never contain a key. */
  readonly name: string
  complete(request: CompletionRequest): Promise<string>
}

/**
 * Thrown for a provider-side failure. The caller degrades to manual entry.
 *
 * `reason` is a fixed slug, not free text, so it can go in a log line without
 * any chance of carrying a customer's name or plate with it. It exists because
 * a label of `openrouter_unknown` was true and useless: an intermittent
 * one-in-three failure looked identical to a hard outage.
 */
export type FailureReason =
  | 'http_error'
  | 'error_body'
  | 'empty_completion'
  | 'not_json'
  | 'not_object'
  | 'missing_work_items'
  | 'refusal'
  | 'no_text_block'
  | 'request_failed'

export class ProviderError extends Error {
  constructor(
    readonly provider: string,
    readonly status: number | null,
    readonly reason: FailureReason,
  ) {
    super(reason)
    this.name = 'ProviderError'
  }

  /** Safe to log: provider, reason and status only — never any content. */
  get label(): string {
    return `${this.provider}_${this.reason}${this.status === null ? '' : `_${this.status}`}`
  }
}
