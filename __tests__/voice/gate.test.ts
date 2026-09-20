import { callerIp, sharedSecretOk } from '../../server/src/gate'

/**
 * The gate in front of the extraction endpoint.
 *
 * It guards a key that spends real money, so the cases worth pinning down are
 * the ones where a mistake opens the endpoint quietly: a missing header being
 * treated as a match, a prefix counting as the whole secret, or a
 * misconfiguration turning the check off without anyone noticing.
 */

const withHeaders = (headers: Record<string, string>) =>
  new Request('https://example.test/voice/extract', { method: 'POST', headers })

describe('sharedSecretOk', () => {
  it('accepts the matching secret', () => {
    expect(sharedSecretOk(withHeaders({ 'x-getbill-key': 's3cret' }), 's3cret')).toBe(true)
  })

  it('rejects a wrong secret', () => {
    expect(sharedSecretOk(withHeaders({ 'x-getbill-key': 'nope' }), 's3cret')).toBe(false)
  })

  it('rejects a missing header rather than treating absence as a match', () => {
    expect(sharedSecretOk(withHeaders({}), 's3cret')).toBe(false)
  })

  it('rejects an empty header against a configured secret', () => {
    expect(sharedSecretOk(withHeaders({ 'x-getbill-key': '' }), 's3cret')).toBe(false)
  })

  it('rejects a prefix and a superstring', () => {
    expect(sharedSecretOk(withHeaders({ 'x-getbill-key': 's3cr' }), 's3cret')).toBe(false)
    expect(sharedSecretOk(withHeaders({ 'x-getbill-key': 's3cretX' }), 's3cret')).toBe(false)
  })

  it('is case sensitive', () => {
    expect(sharedSecretOk(withHeaders({ 'x-getbill-key': 'S3CRET' }), 's3cret')).toBe(false)
  })

  it('is open when no secret is configured, which is the dev default', () => {
    // Deliberate: `wrangler dev` should work with no ceremony. The cost of
    // this convenience is that a Worker deployed without the secret set is
    // wide open, which is why the README says so in bold.
    expect(sharedSecretOk(withHeaders({}), undefined)).toBe(true)
    expect(sharedSecretOk(withHeaders({}), '')).toBe(true)
  })
})

describe('callerIp', () => {
  it('reads the address Cloudflare supplies', () => {
    expect(callerIp(withHeaders({ 'cf-connecting-ip': '203.0.113.9' }))).toBe('203.0.113.9')
  })

  it('is null off Cloudflare, so the IP limit simply does not apply', () => {
    // Notably it does NOT fall back to x-forwarded-for, which the client can
    // set freely — trusting that would make the IP counter as spoofable as
    // the device one and defeat the reason it exists.
    expect(callerIp(withHeaders({ 'x-forwarded-for': '198.51.100.1' }))).toBeNull()
  })
})
