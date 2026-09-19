import type { ExtractResult } from './sanitise'

/**
 * Deterministic extraction from a dictated transcript. No network, no model,
 * no cost, and instant.
 *
 * Its one real advantage over a language model: it matches against the user's
 * **own saved customers and vehicles**, which is a closed set. For the repeat
 * customer — the case that matters most — matching a mangled transcript
 * against a known list is more reliable than open-ended extraction.
 *
 * Its weakness is rambling speech about a *new* customer, where there is
 * nothing to match against. That degrades to fewer filled fields, never to
 * wrong ones: anything missed is typed, exactly as it would be today.
 *
 * Like the remote path, it never extracts money or hours.
 */

export type LocalParseInput = {
  transcript: string
  regionCode: string
  knownCustomers: string[]
  knownVehicles: string[]
}

/** Covers the overwhelming majority of vehicles these trades see. */
const VEHICLE_MAKES = [
  'abarth', 'alfa romeo', 'audi', 'bentley', 'bmw', 'chevrolet', 'chrysler',
  'citroen', 'citroën', 'cupra', 'dacia', 'daihatsu', 'dodge', 'ds', 'fiat',
  'ford', 'genesis', 'gmc', 'honda', 'hyundai', 'infiniti', 'isuzu', 'iveco',
  'jaguar', 'jeep', 'kia', 'land rover', 'lexus', 'mazda', 'mercedes',
  'mercedes-benz', 'mg', 'mini', 'mitsubishi', 'nissan', 'opel', 'peugeot',
  'polestar', 'porsche', 'ram', 'renault', 'seat', 'skoda', 'škoda', 'smart',
  'ssangyong', 'subaru', 'suzuki', 'tesla', 'toyota', 'vauxhall', 'volkswagen',
  'volvo', 'vw',
]

/** Words that end a vehicle phrase, so "Ford, oil change" doesn't yield model "oil". */
const SEGMENT_BREAK = /[,;.]|\band\b|\bthen\b|\balso\b/

const WORK_SPLIT = /,|;|\band\b|\bthen\b|\balso\b|\bplus\b/

/** Filler a mechanic says that is not part of the work. */
const LEADING_FILLER =
  /^(?:right|ok|okay|so|erm|um|uh|well|yeah|just|and|then|also|did|done|i|we)\b[\s,]*/i

export function parseLocally(input: LocalParseInput): ExtractResult {
  const transcript = input.transcript.trim()
  const lower = transcript.toLowerCase()

  const customerName = matchCustomer(lower, input.knownCustomers)
  const vehicle = matchVehicle(transcript, lower, input.knownVehicles, input.regionCode)
  const mileage = matchMileage(lower)

  return {
    customerName,
    vehicle,
    mileage,
    // Deliberately null on this path. Spoken numerals ("two and a half at
    // seventy five") are precisely what deterministic parsing gets wrong, and a
    // wrong figure in a confirmation dialog is worse than an empty one: it
    // invites a tired thumb to accept it.
    labourHours: null,
    labourRate: null,
    workItems: extractWorkItems(transcript, {
      customerName,
      make: vehicle.make,
      model: vehicle.model,
      plate: vehicle.plate,
    }),
  }
}

// ------------------------------------------------------------------ customer

/**
 * Finds a saved customer mentioned in the transcript, tolerating the
 * mis-transcription that proper nouns always attract ("John Smyth", "Jon Smith").
 */
export function matchCustomer(lowerTranscript: string, known: string[]): string | null {
  let best: { name: string; score: number } | null = null

  for (const name of known) {
    const score = nameScore(lowerTranscript, name.toLowerCase())
    if (score > 0 && (!best || score > best.score)) best = { name, score }
  }

  return best ? best.name : null
}

function nameScore(haystack: string, name: string): number {
  const parts = name.split(/\s+/).map(normaliseWord).filter((part) => part.length > 1)
  if (parts.length === 0) return 0

  const words = haystack.split(/\s+/).map(normaliseWord)
  let matched = 0

  for (const part of parts) {
    if (words.some((word) => isCloseEnough(word, part))) matched += 1
  }

  // Require every part of a multi-word name, so "John" alone does not select
  // "John Smith" when "John Doe" is also saved.
  return matched === parts.length ? matched : 0
}

/** Edit distance tolerance scaled to word length — short words must match exactly. */
export function isCloseEnough(candidate: string, target: string): boolean {
  if (candidate === target) return true
  if (target.length <= 3) return false
  const allowed = target.length <= 5 ? 1 : 2
  return levenshtein(candidate, target) <= allowed
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)

  for (let i = 1; i <= a.length; i += 1) {
    const current = [i]
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost)
    }
    previous = current
  }

  return previous[b.length]
}

// ------------------------------------------------------------------- vehicle

type ParsedVehicle = ExtractResult['vehicle']

function matchVehicle(
  transcript: string,
  lower: string,
  knownVehicles: string[],
  regionCode: string,
): ParsedVehicle {
  const year = matchYear(lower)
  const plate = matchPlate(transcript, regionCode)

  // A saved vehicle wins — it is a closed set, so matching it is reliable.
  const saved = matchSavedVehicle(lower, knownVehicles)
  if (saved) return { year: year ?? saved.year, make: saved.make, model: saved.model, plate }

  const fromMake = matchMakeAndModel(transcript, lower)
  return { year, make: fromMake.make, model: fromMake.model, plate }
}

function matchSavedVehicle(
  lower: string,
  knownVehicles: string[],
): { year: number | null; make: string | null; model: string | null } | null {
  for (const entry of knownVehicles) {
    const parts = entry.trim().split(/\s+/)
    if (parts.length === 0) continue

    const year = /^\d{4}$/.test(parts[0]) ? Number(parts[0]) : null
    const rest = year === null ? parts : parts.slice(1)
    if (rest.length === 0) continue

    const make = rest[0]
    const model = rest.slice(1).join(' ') || null

    // A model is distinctive ("F-150"); a bare make is not, so require the
    // model to appear when the saved entry has one.
    const needle = (model ?? make).toLowerCase()
    if (containsPhrase(lower, needle)) {
      return { year, make, model }
    }
  }
  return null
}

function matchMakeAndModel(
  transcript: string,
  lower: string,
): { make: string | null; model: string | null } {
  for (const make of VEHICLE_MAKES) {
    const index = lower.indexOf(make)
    if (index === -1) continue
    // Must be a whole word, so "mg" does not match inside "damage".
    if (!isWordBoundary(lower, index, make.length)) continue

    const after = transcript.slice(index + make.length)
    const segment = after.split(SEGMENT_BREAK)[0] ?? ''
    const model = segment.trim().split(/\s+/).filter(Boolean).slice(0, 2).join(' ')

    return {
      make: titleCase(transcript.slice(index, index + make.length)),
      model: model === '' ? null : stripPunctuation(model),
    }
  }
  return { make: null, model: null }
}

export function matchYear(lower: string): number | null {
  const nextYear = new Date().getFullYear() + 1
  for (const match of lower.matchAll(/\b(19\d{2}|20\d{2})\b/g)) {
    const year = Number(match[1])
    if (year >= 1900 && year <= nextYear) return year
  }
  return null
}

/**
 * Registration plates. Deliberately conservative — a wrong plate on an invoice
 * is worse than a missing one the user types.
 */
export function matchPlate(transcript: string, regionCode: string): string | null {
  const patterns: Record<string, RegExp> = {
    // UK current style: two letters, two digits, space, three letters.
    GB: /\b([A-Za-z]{2}\d{2}\s?[A-Za-z]{3})\b/,
    IE: /\b(\d{2,3}\s?[A-Za-z]{1,2}\s?\d{1,6})\b/,
  }

  const pattern = patterns[regionCode]
  if (!pattern) return null

  const match = transcript.match(pattern)
  return match ? match[1].toUpperCase().replace(/\s+/g, ' ') : null
}

// ------------------------------------------------------------------- mileage

export function matchMileage(lower: string): number | null {
  // "86,500 miles", "86500 km", "mileage 86500", "86.5 thousand miles"
  const withUnit = lower.match(
    /\b([\d][\d,\s]{2,})\s*(?:miles|mile|mi|km|kilometres|kilometers|k\b)/,
  )
  if (withUnit) return toNumber(withUnit[1])

  const labelled = lower.match(/\b(?:mileage|odometer|clock(?:ed)?)\D{0,12}?([\d][\d,\s]{2,})/)
  if (labelled) return toNumber(labelled[1])

  return null
}

function toNumber(raw: string): number | null {
  const digits = raw.replace(/[^\d]/g, '')
  if (digits === '') return null
  const value = Number(digits)
  return Number.isSafeInteger(value) ? value : null
}

// ---------------------------------------------------------------- work items

function extractWorkItems(
  transcript: string,
  recognised: {
    customerName: string | null
    make: string | null
    model: string | null
    plate: string | null
  },
): string[] {
  let remaining = transcript

  // Remove what has already been captured as a field, so it does not reappear
  // as a work line on the invoice.
  for (const value of [recognised.plate, recognised.model, recognised.make]) {
    if (value) remaining = removePhrase(remaining, value)
  }
  if (recognised.customerName) {
    for (const part of recognised.customerName.split(/\s+/)) {
      remaining = removePhrase(remaining, part)
    }
  }
  remaining = remaining
    .replace(/\b(?:19|20)\d{2}\b/g, ' ')
    .replace(
      /\b[\d][\d,\s]{2,}\s*(?:miles|mile|mi|km|kilometres|kilometers)\b/gi,
      ' ',
    )

  return remaining
    .split(WORK_SPLIT)
    .map(cleanWorkItem)
    .filter((item) => item.length > 2)
    .slice(0, 25)
}

function cleanWorkItem(raw: string): string {
  // A possessive left behind after the customer's name was removed.
  let item = raw.replace(/(^|\s)['’]s\b/g, ' ').replace(/\s+/g, ' ').trim()

  // Filler stacks up — "right so I did..." — so strip until none is left
  // rather than removing only the first word.
  for (let pass = 0; pass < 6; pass += 1) {
    const stripped = item.replace(LEADING_FILLER, '')
    if (stripped === item) break
    item = stripped
  }

  item = item.replace(/^[\s,;.\-–—]+|[\s,;.\-–—]+$/g, '')
  if (item === '') return ''
  return item.charAt(0).toUpperCase() + item.slice(1)
}

/** Drops surrounding punctuation and a possessive, so "Smith's" matches "Smith". */
function normaliseWord(word: string): string {
  return stripPunctuation(word.replace(/['’]s$/i, ''))
}

// ------------------------------------------------------------------- helpers

function removePhrase(haystack: string, phrase: string): string {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return haystack.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), ' ')
}

function containsPhrase(lower: string, phrase: string): boolean {
  const index = lower.indexOf(phrase.toLowerCase())
  return index !== -1 && isWordBoundary(lower, index, phrase.length)
}

function isWordBoundary(text: string, index: number, length: number): boolean {
  const before = index === 0 ? ' ' : text[index - 1]
  const after = text[index + length] ?? ' '
  return !/[a-z0-9]/i.test(before) && !/[a-z0-9]/i.test(after)
}

function stripPunctuation(value: string): string {
  return value.replace(/^[^\w-]+|[^\w-]+$/g, '')
}

function titleCase(value: string): string {
  return value
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}
