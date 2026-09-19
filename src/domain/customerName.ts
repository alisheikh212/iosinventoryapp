/**
 * Customer name matching, used to decide whether a spoken or typed name refers
 * to a customer already on file rather than a new one.
 *
 * Pure so it can be tested without a database: expo-sqlite does not run under
 * Jest, so anything the repository needs proven lives here instead.
 */

/**
 * The comparison key for a name: trimmed, inner whitespace collapsed, case
 * folded.
 *
 * Case and stray spacing are the two ways the *same* name arrives looking
 * different — "dave patel", "Dave  Patel" from a paste, "Dave Patel " from a
 * keyboard — so folding them is safe. Nothing else is folded: punctuation and
 * accents stay, because "O'Neill" and "ONeill", or "Muller" and "Müller", may
 * genuinely be two people.
 */
export function normaliseCustomerName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase()
}

/**
 * The first candidate whose name normalises to the same key, or null.
 *
 * Exact-after-normalisation, deliberately — no edit distance, no first-name or
 * surname-only match, no phonetic comparison. A false positive here does not
 * show up as a duplicate row; it silently files a job, and then an invoice,
 * against the wrong person's account. "J Patel" and "Jay Patel" may well be the
 * same customer, and may equally be a father and son on the same street. Only
 * the person who did the work can tell, and they can: picking the right
 * customer from the list takes one tap, whereas noticing a job attached to the
 * wrong account may take until the wrong invoice has been sent.
 *
 * The fuzziness belongs one step earlier instead. The voice extractor is given
 * the saved customer names as vocabulary and already prefers a known name when
 * one plausibly matches what was said, so by the time a name reaches here it
 * has usually been snapped to the stored spelling. This function's job is to
 * honour that, not to guess a second time — and when the extractor returns a
 * name it did not recognise, a new customer is the honest answer.
 */
export function findCustomerByName<T extends { name: string }>(
  candidates: readonly T[],
  name: string,
): T | null {
  const key = normaliseCustomerName(name)
  if (key === '') return null

  return candidates.find((candidate) => normaliseCustomerName(candidate.name) === key) ?? null
}
