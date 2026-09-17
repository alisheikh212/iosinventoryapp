import { parseResult } from '../../server/src/extract'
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

  it('strips money and hours whatever the model sends', () => {
    // The rule that voice never fills a price or an hour count is enforced
    // here, for every provider, rather than trusted to a prompt. A cheaper
    // model ignoring that instruction must not become a wrong bill.
    const overreaching = JSON.stringify({
      customerName: 'Dave Wilson',
      vehicle: { year: null, make: null, model: null, plate: null },
      mileage: null,
      workItems: ['Front brake pads replaced'],
      labourHours: 2.5,
      labourRate: 75,
      totalPrice: 187.5,
    })

    const result = parseResult('openrouter', overreaching) as Record<string, unknown>
    expect(result.labourHours).toBeUndefined()
    expect(result.labourRate).toBeUndefined()
    expect(result.totalPrice).toBeUndefined()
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
