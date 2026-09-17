/**
 * Which provider to use, decided from configuration alone.
 *
 * Kept separate from constructing one so the rules can be tested without
 * pulling a vendor SDK into the test run. The rules are small but each exists
 * because of a way this goes wrong in practice.
 */

export type ProviderKind = 'openrouter' | 'anthropic'

export type ProviderEnv = {
  VOICE_PROVIDER?: string
  VOICE_MODEL?: string
  OPENROUTER_API_KEY?: string
  ANTHROPIC_API_KEY?: string
}

export type ProviderChoice = {
  kind: ProviderKind
  apiKey: string
  /** Null means "use that provider's default model". */
  model: string | null
}

export class ProviderConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProviderConfigError'
  }
}

export function selectProvider(env: ProviderEnv): ProviderChoice {
  const requested = env.VOICE_PROVIDER?.trim().toLowerCase()
  const model = env.VOICE_MODEL?.trim() || null

  const openRouterKey = env.OPENROUTER_API_KEY?.trim()
  const anthropicKey = env.ANTHROPIC_API_KEY?.trim()

  if (requested && requested !== 'openrouter' && requested !== 'anthropic') {
    // A typo in VOICE_PROVIDER must not silently fall through to whichever key
    // happens to be set — that is how you end up paying frontier prices while
    // believing you switched to a cheap model.
    throw new ProviderConfigError(`Unknown VOICE_PROVIDER: ${requested}`)
  }

  if (requested === 'openrouter') {
    if (!openRouterKey) throw new ProviderConfigError('OPENROUTER_API_KEY is not set')
    return { kind: 'openrouter', apiKey: openRouterKey, model }
  }

  if (requested === 'anthropic') {
    if (!anthropicKey) throw new ProviderConfigError('ANTHROPIC_API_KEY is not set')
    return { kind: 'anthropic', apiKey: anthropicKey, model }
  }

  // Nothing requested: whichever key exists wins, OpenRouter first. If both are
  // set that is almost always a migration in progress, and the cheaper one is
  // the safer place to land.
  if (openRouterKey) return { kind: 'openrouter', apiKey: openRouterKey, model }
  if (anthropicKey) return { kind: 'anthropic', apiKey: anthropicKey, model }

  throw new ProviderConfigError(
    'No voice provider configured: set OPENROUTER_API_KEY or ANTHROPIC_API_KEY',
  )
}
