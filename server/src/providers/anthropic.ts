import Anthropic from '@anthropic-ai/sdk'
import { ProviderError, type CompletionRequest, type Provider } from './types'

/**
 * Anthropic, via the official SDK.
 *
 * Kept as an option rather than removed: it is the most reliable at this task,
 * and the seam exists precisely so the choice can change with a bill or a
 * benchmark rather than a rewrite.
 */

export const DEFAULT_MODEL = 'claude-opus-5'

export function anthropicProvider(apiKey: string, model = DEFAULT_MODEL): Provider {
  const client = new Anthropic({ apiKey })

  return {
    name: 'anthropic',

    async complete({ system, user, schema }: CompletionRequest): Promise<string> {
      try {
        const response = await client.messages.create({
          model,
          max_tokens: 2048,
          system,
          output_config: {
            // Short, scoped extraction — low effort keeps latency and cost down
            // without hurting quality on a task this bounded.
            effort: 'low',
            format: { type: 'json_schema', schema },
          },
          messages: [{ role: 'user', content: user }],
        })

        if (response.stop_reason === 'refusal') {
          throw new ProviderError('anthropic', null, 'refusal')
        }

        const textBlock = response.content.find(
          (block): block is Anthropic.TextBlock => block.type === 'text',
        )
        if (!textBlock) throw new ProviderError('anthropic', null, 'no_text_block')

        return textBlock.text
      } catch (error) {
        if (error instanceof ProviderError) throw error
        if (error instanceof Anthropic.APIError) {
          throw new ProviderError('anthropic', error.status ?? null, 'request_failed')
        }
        throw new ProviderError('anthropic', null, 'request_failed')
      }
    },
  }
}
