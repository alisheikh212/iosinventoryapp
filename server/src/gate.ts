/**
 * Who is allowed to reach the extraction endpoint at all.
 *
 * This sits in front of the entitlement check and answers a cruder question:
 * is this request even from our app? It exists because the endpoint holds a
 * key that spends real money, and an unauthenticated URL on the public
 * internet gets found.
 *
 * **CORS is not a defence.** The response sets permissive CORS headers so the
 * app can call it, but those are enforced by browsers and ignored entirely by
 * anything else. `curl` does not care.
 */

/**
 * A shared secret, checked only when one is configured.
 *
 * **Its weakness is structural and worth stating plainly:** the app is a
 * mobile binary, so the secret ships inside it and can be extracted by anyone
 * willing to unpack the bundle. It is not authentication. What it does stop is
 * opportunistic scanning — a crawler or a scraper that finds the URL and POSTs
 * to it — which is the realistic threat for an endpoint nobody has been told
 * about.
 *
 * The real gate is the entitlement check, which requires a device to match a
 * paying subscriber. Until that is wired, this is what stands between the
 * endpoint and an unbounded bill, and it should be treated as a delay rather
 * than a lock.
 *
 * Unset means open, so `wrangler dev` works with no ceremony. Production must
 * set it — see server/README.md.
 */
export function sharedSecretOk(request: Request, expected: string | undefined): boolean {
  if (!expected) return true

  const provided = request.headers.get('x-getbill-key')
  return provided !== null && timingSafeEqual(provided, expected)
}

/**
 * Compares without leaking length or content through timing.
 *
 * Over the public internet the signal is almost certainly buried in network
 * jitter, so this is closer to hygiene than to a live threat. It costs four
 * lines, and the alternative is explaining one day why the comparison that
 * guards a spending key was the naive one.
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false

  let diff = 0
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index)
  }
  return diff === 0
}

/**
 * The caller's IP, as Cloudflare sees it.
 *
 * Used for a rate limit that does not depend on anything the client says
 * about itself. The per-device counter is honest bookkeeping for an honest
 * app — `deviceId` is generated on the phone and sent in the body, so
 * rotating it resets the count and the cap does nothing against someone who
 * does not want it to.
 *
 * An IP is not a perfect identity either: a whole café shares one, and an
 * attacker with a proxy pool defeats it. It is a different axis, which is the
 * point — both have to be beaten at once.
 */
export function callerIp(request: Request): string | null {
  return request.headers.get('cf-connecting-ip')
}
