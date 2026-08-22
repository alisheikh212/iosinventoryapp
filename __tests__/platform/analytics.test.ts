import { toRecord, type AnalyticsEvent } from '@/analytics/events'

/**
 * The privacy promise made in the App Store declaration is only as good as what
 * actually leaves the phone (docs/PRD.md §11). These tests check every event in
 * the taxonomy rather than trusting that nobody added a field in a hurry.
 */

/** One of every event, so the sweep below cannot miss a variant. */
const ALL_EVENTS: AnalyticsEvent[] = [
  { name: 'app_opened', firstOpen: true },
  { name: 'job_started', entry: 'voice' },
  { name: 'voice_recording_started' },
  { name: 'voice_extraction_succeeded', durationMs: 1400, fieldsFilled: 4 },
  { name: 'voice_extraction_failed', reason: 'timeout' },
  { name: 'job_saved', hasPhotos: true, hasSignature: false, lineItemCount: 3 },
  { name: 'invoice_generated', templateId: 'classic', offline: true },
  { name: 'invoice_shared', channelAvailable: true },
  { name: 'invoice_marked_paid' },
  { name: 'free_limit_reached' },
  { name: 'paywall_viewed', trigger: 'limit' },
  { name: 'subscription_started', plan: 'weekly' },
  { name: 'subscription_cancelled' },
  { name: 'trial_started' },
  { name: 'trial_expired' },
]

describe('analytics taxonomy', () => {
  it('matches the event list in the PRD', () => {
    expect(ALL_EVENTS.map((event) => event.name)).toEqual([
      'app_opened',
      'job_started',
      'voice_recording_started',
      'voice_extraction_succeeded',
      'voice_extraction_failed',
      'job_saved',
      'invoice_generated',
      'invoice_shared',
      'invoice_marked_paid',
      'free_limit_reached',
      'paywall_viewed',
      'subscription_started',
      'subscription_cancelled',
      'trial_started',
      'trial_expired',
    ])
  })

  /**
   * Split on camelCase and compare whole words. A substring match is not good
   * enough in either direction: it flags `templateId` (which contains "plate")
   * while a real offender like `customerName` would be caught anyway.
   */
  const wordsIn = (key: string) => key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(' ')

  it('never carries a property that could name a person or a vehicle', () => {
    const forbidden = new Set([
      'name', 'customer', 'phone', 'email', 'address', 'plate', 'reg',
      'registration', 'vehicle', 'make', 'model', 'notes', 'transcript',
    ])
    for (const event of ALL_EVENTS) {
      for (const key of Object.keys(toRecord(event, 'device-1').properties)) {
        for (const word of wordsIn(key)) {
          expect(forbidden.has(word)).toBe(false)
        }
      }
    }
  })

  it('never carries a monetary amount', () => {
    const monetary = new Set([
      'amount', 'total', 'price', 'minor', 'cost', 'rate', 'subtotal', 'tax', 'revenue',
    ])
    for (const event of ALL_EVENTS) {
      for (const key of Object.keys(toRecord(event, 'device-1').properties)) {
        for (const word of wordsIn(key)) {
          expect(monetary.has(word)).toBe(false)
        }
      }
    }
  })

  it('catches an offending property if one is ever added', () => {
    // Guards the guard: proves the sweep above would actually fail.
    const wordsOf = (key: string) => wordsIn(key)
    expect(wordsOf('customerName')).toContain('customer')
    expect(wordsOf('totalMinor')).toContain('total')
    expect(wordsOf('templateId')).not.toContain('plate')
  })

  it('carries only primitives, so no object can smuggle a field through', () => {
    for (const event of ALL_EVENTS) {
      for (const value of Object.values(toRecord(event, 'device-1').properties)) {
        expect(['string', 'number', 'boolean']).toContain(typeof value)
      }
    }
  })

  it('identifies the install, not the person', () => {
    const record = toRecord({ name: 'trial_started' }, 'install-abc')
    expect(record.distinctId).toBe('install-abc')
    expect(record.properties).toEqual({})
  })

  it('separates the event name from its properties', () => {
    expect(toRecord({ name: 'paywall_viewed', trigger: 'voice' }, 'd')).toEqual({
      event: 'paywall_viewed',
      properties: { trigger: 'voice' },
      distinctId: 'd',
    })
  })
})
