import { anthropicProvider } from './anthropic'
import { openRouterProvider } from './openrouter'
import { selectProvider, type ProviderEnv } from './select'
import type { Provider } from './types'

export * from './types'
export * from './select'

/**
 * Builds the configured provider.
 *
 * Throws when nothing is configured rather than silently degrading: a Worker
 * deployed without a key should fail at the first request with a clear reason,
 * not quietly answer every voice note with an empty form.
 */
export function providerFor(env: ProviderEnv): Provider {
  const choice = selectProvider(env)

  return choice.kind === 'openrouter'
    ? openRouterProvider(choice.apiKey, choice.model ?? undefined)
    : anthropicProvider(choice.apiKey, choice.model ?? undefined)
}
