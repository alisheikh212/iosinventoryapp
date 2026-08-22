/**
 * Errors whose message is safe to put in front of a user.
 *
 * Screens used to render `error.message` from any thrown value, which meant a
 * SQLite constraint violation reached a mobile mechanic as
 * "FunctionCallException: Calling the 'runSync' function has failed (at
 * ExpoModulesCore/SyncFunctionDefinition.swift:94)". That is frightening,
 * unactionable, and tells them nothing about whether their work is safe.
 *
 * Extending this class is a deliberate statement that the message was written
 * for a person. Everything else — a native exception, a bug in our own code,
 * anything thrown by a library — is replaced with a plain sentence by
 * `messageForUser`, and only the developer sees the original.
 */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message)
    this.name = new.target.name
  }
}

/**
 * The message to show for a caught value.
 *
 * `fallback` should say what happened in plain language and, where it is true,
 * reassure that the job is not lost — that is the question the user actually
 * has (docs/PRD.md §10).
 */
export function messageForUser(error: unknown, fallback: string): string {
  return error instanceof UserFacingError ? error.message : fallback
}
