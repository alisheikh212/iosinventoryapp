import { extractJob, parseResult } from '../../server/src/extract'
import { unwrapJson } from '../../server/src/providers/openrouter'
import { ProviderConfigError, selectProvider } from '../../server/src/providers/select'

/**
 * The provider seam.
 *
 * Extraction runs on whichever model is configured, so the guarantees the app
 * depends on cannot live in a prompt — they have to survive a cheaper model
 * behaving worse than the one they were written against. These tests cover the
 * two places that happens: choosing a provider, and trusting its output.
 */

describe('choosing a provider', () => {
  it('uses OpenRouter when only its key is set', () => {
    expect(selectProvider({ OPENROUTER_API_KEY: 'sk-or-1' })).toEqual({
      kind: 'openrouter',
      apiKey: 'sk-or-1',
      model: null,
    })
  })

  it('prefers OpenRouter when both keys exist, since that is a migration', () => {
    const choice = selectProvider({ OPENROUTER_API_KEY: 'sk-or-1', ANTHROPIC_API_KEY: 'sk-ant-1' })
    expect(choice.kind).toBe('openrouter')
  })

  it('honours an explicit choice over which keys happen to be present', () => {
    const choice = selectProvider({
      VOICE_PROVIDER: 'anthropic',
      OPENROUTER_API_KEY: 'sk-or-1',
      ANTHROPIC_API_KEY: 'sk-ant-1',
    })
    expect(choice.kind).toBe('anthropic')
  })

  it('refuses a typo rather than falling back to whatever key is set', () => {
    // Falling through here is how you end up paying frontier prices while
    // believing you switched to a cheap model.
    expect(() =>
      selectProvider({ VOICE_PROVIDER: 'openrouterr', OPENROUTER_API_KEY: 'sk-or-1' }),
    ).toThrow(ProviderConfigError)
  })

  it('refuses a provider whose key is missing instead of using the other one', () => {
    expect(() =>
      selectProvider({ VOICE_PROVIDER: 'openrouter', ANTHROPIC_API_KEY: 'sk-ant-1' }),
    ).toThrow(ProviderConfigError)
  })

  it('fails loudly when nothing is configured', () => {
    expect(() => selectProvider({})).toThrow(ProviderConfigError)
  })

  it('passes a model override through, and treats blank as unset', () => {
    expect(selectProvider({ OPENROUTER_API_KEY: 'k', VOICE_MODEL: 'google/gemini-2.5-flash' }).model)
      .toBe('google/gemini-2.5-flash')
    expect(selectProvider({ OPENROUTER_API_KEY: 'k', VOICE_MODEL: '  ' }).model).toBeNull()
  })
})

describe('tolerating how cheaper models actually reply', () => {
  it('unwraps a markdown fence', () => {
    // Models that ignore json_schema still return valid JSON, just fenced.
    // Tolerating this is the difference between a cheap model working and a
    // cheap model looking broken.
    expect(unwrapJson('```json\n{"a":1}\n```')).toBe('{"a":1}')
    expect(unwrapJson('```\n{"a":1}\n```')).toBe('{"a":1}')
  })

  it('leaves plain JSON alone', () => {
    expect(unwrapJson('  {"a":1}  ')).toBe('{"a":1}')
  })
})

describe('never trusting the provider', () => {
  const valid = JSON.stringify({
    customerName: 'Dave Wilson',
    vehicle: { year: 2018, make: 'Ford', model: 'Focus', plate: 'ab12 cde' },
    mileage: 84320,
    workItems: ['Front brake pads replaced'],
  })

  it('accepts a well-formed result', () => {
    const result = parseResult('openrouter', valid)
    expect(result.workItems).toEqual(['Front brake pads replaced'])
    expect(result.customerName).toBe('Dave Wilson')
  })

  it('keeps labour hours and rate, and discards every other figure', () => {
    // Labour is proposed to the user for confirmation, so it survives. A total
    // does not: the app computes the total from parts and labour it holds, and
    // a spoken one would silently disagree with the invoice.
    const overreaching = JSON.stringify({
      customerName: 'Dave Wilson',
      vehicle: { year: null, make: null, model: null, plate: null },
      mileage: null,
      workItems: ['Front brake pads replaced'],
      labourHours: 2.5,
      labourRate: 75,
      totalPrice: 187.5,
      partsCost: 89,
      deposit: 50,
    })

    const result = parseResult('openrouter', overreaching) as Record<string, unknown>
    expect(result.labourHours).toBe(2.5)
    expect(result.labourRate).toBe(75)
    expect(result.totalPrice).toBeUndefined()
    expect(result.partsCost).toBeUndefined()
    expect(result.deposit).toBeUndefined()
  })

  it('throws on a response that is not JSON', () => {
    expect(() => parseResult('openrouter', 'I could not do that')).toThrow()
  })

  it('throws on JSON that is not an object', () => {
    expect(() => parseResult('openrouter', '["brake pads"]')).toThrow()
  })

  it('throws when workItems is missing, rather than filling a blank form', () => {
    const noWork = JSON.stringify({ customerName: 'Dave', vehicle: null, mileage: null })
    expect(() => parseResult('openrouter', noWork)).toThrow()
  })
})

describe('retrying a transient provider failure', () => {
  // A failed call does not surface an error to the user — it silently falls
  // back to local parsing, so they just see voice "not working" again. That is
  // why an intermittent empty response is worth one more round trip.
  const { ProviderError } = jest.requireActual<
    typeof import('../../server/src/providers/types')
  >('../../server/src/providers/types')

  const valid = JSON.stringify({
    customerName: null,
    vehicle: { year: null, make: 'Vauxhall', model: 'Corsa', plate: 'BD64 WRX' },
    mileage: 92000,
    workItems: ['Replaced the alternator'],
  })

  const request = {
    transcript: 'Vauxhall Corsa BD64 WRX, replaced the alternator',
    regionCode: 'GB',
    knownCustomers: [],
    knownVehicles: [],
  }

  const providerThatFailsOnce = (error: Error) => {
    let calls = 0
    return {
      name: 'openrouter',
      complete: jest.fn(async () => {
        calls += 1
        if (calls === 1) throw error
        return valid
      }),
    }
  }

  it('succeeds on the second attempt after an empty completion', async () => {
    const provider = providerThatFailsOnce(
      new ProviderError('openrouter', null, 'empty_completion'),
    )

    const result = await extractJob(provider, request)
    expect(result.workItems).toEqual(['Replaced the alternator'])
    expect(provider.complete).toHaveBeenCalledTimes(2)
  })

  it('retries a 429 and a 503, which are not our fault', async () => {
    for (const status of [429, 503]) {
      const provider = providerThatFailsOnce(
        new ProviderError('openrouter', status, 'http_error'),
      )
      await expect(extractJob(provider, request)).resolves.toBeDefined()
      expect(provider.complete).toHaveBeenCalledTimes(2)
    }
  })

  it('does not retry a 400, which would fail identically', async () => {
    const provider = providerThatFailsOnce(
      new ProviderError('openrouter', 400, 'http_error'),
    )

    await expect(extractJob(provider, request)).rejects.toThrow()
    expect(provider.complete).toHaveBeenCalledTimes(1)
  })

  it('does not retry a malformed answer — asking again just costs latency', async () => {
    const provider = {
      name: 'openrouter',
      complete: jest.fn(async () => JSON.stringify({ customerName: 'Dave' })),
    }

    await expect(extractJob(provider, request)).rejects.toThrow()
    expect(provider.complete).toHaveBeenCalledTimes(1)
  })

  it('gives up after one retry rather than looping', async () => {
    const provider = {
      name: 'openrouter',
      complete: jest.fn(async () => {
        throw new ProviderError('openrouter', null, 'empty_completion')
      }),
    }

    await expect(extractJob(provider, request)).rejects.toThrow()
    expect(provider.complete).toHaveBeenCalledTimes(2)
  })
})
