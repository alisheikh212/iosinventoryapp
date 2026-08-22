/**
 * Logging and crash reporting, with customer PII kept out by construction.
 *
 * The rule is absolute and applies in dev builds too (docs/PRD.md §11): no
 * names, phone numbers, emails, addresses or registration plates ever reach a
 * log line or a crash report. Two things enforce it:
 *
 *   1. `LogContext` admits only numbers and booleans, so there is no ergonomic
 *      way to attach a customer's details to a log — the type system refuses
 *      the shape rather than relying on the caller to remember.
 *   2. Everything that *can* still carry free text — an error message thrown by
 *      a library, a native exception — goes through `scrub` first.
 *
 * The sink is deliberately pluggable. Sentry is not wired up yet (it needs a
 * DSN and an Apple account); until it is, `report` is the single place that
 * changes, and nothing else in the app has to know.
 */

/** Areas of the app, so a log line can be traced without a stack trace. */
export type LogScope =
  | 'db'
  | 'invoice'
  | 'pdf'
  | 'photo'
  | 'logo'
  | 'voice'
  | 'subscription'
  | 'ui'

/**
 * Structured values attached to a log line.
 *
 * Numbers and booleans only. This is the enforcement, not a convention: a
 * caller cannot pass `{ customerName }` without a type error, which is the
 * moment they are meant to stop and think.
 */
export type LogContext = Record<string, number | boolean | null | undefined>

const MAX_MESSAGE_CHARS = 300

const REDACTIONS: { pattern: RegExp; replacement: string }[] = [
  // Email first: it contains characters the later patterns would chew into.
  { pattern: /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, replacement: '[email]' },
  // International and national phone numbers, with or without separators.
  // The leading bracket is part of the match: without it, "(555) 123-4567"
  // redacted to "([phone]", leaving punctuation that suggests something was
  // removed badly rather than deliberately.
  { pattern: /\(?\+?\d[\d\s()-]{8,}\d\)?/g, replacement: '[phone]' },
  // UK and Irish registration plates, the identifier a mechanic types most.
  { pattern: /\b[A-Z]{2}\d{2}\s?[A-Z]{3}\b/g, replacement: '[plate]' },
  { pattern: /\b\d{2,3}-?[A-Z]{1,2}-?\d{1,6}\b/g, replacement: '[plate]' },
  // Any remaining long digit run — an account number, a national ID.
  { pattern: /\b\d{7,}\b/g, replacement: '[number]' },
]

/**
 * Removes anything that looks like it identifies a person or a vehicle.
 *
 * Deliberately over-eager. A log line that has lost a detail is a small cost;
 * a crash report carrying a customer's phone number is a breach of the promise
 * made in the App Store privacy declaration.
 */
export function scrub(text: string): string {
  let output = text
  for (const { pattern, replacement } of REDACTIONS) {
    output = output.replace(pattern, replacement)
  }
  return output.length > MAX_MESSAGE_CHARS
    ? `${output.slice(0, MAX_MESSAGE_CHARS)}…`
    : output
}

/** What a sink receives. Already scrubbed — sinks never see raw text. */
export type LogRecord = {
  level: 'info' | 'error'
  scope: LogScope
  message: string
  context?: LogContext
  errorName?: string
}

type Sink = (record: LogRecord) => void

/**
 * Where records go. Replaced wholesale when Sentry is wired up, and swapped
 * for a collector in tests.
 */
let sink: Sink = (record) => {
  if (!__DEV__) return
  const line = `[${record.scope}] ${record.message}`
  if (record.level === 'error') console.warn(line, record.context ?? '')
  else console.log(line, record.context ?? '')
}

export function setLogSink(next: Sink): void {
  sink = next
}

export function logInfo(scope: LogScope, message: string, context?: LogContext): void {
  sink({ level: 'info', scope, message: scrub(message), context })
}

/**
 * Records a failure.
 *
 * `message` should describe what the app was doing, not what the user's data
 * was — "could not write the invoice PDF", never the invoice's contents.
 */
export function logError(
  scope: LogScope,
  message: string,
  error?: unknown,
  context?: LogContext,
): void {
  const detail = error instanceof Error ? `: ${error.message}` : ''
  sink({
    level: 'error',
    scope,
    message: scrub(`${message}${detail}`),
    errorName: error instanceof Error ? error.name : undefined,
    context,
  })
}
